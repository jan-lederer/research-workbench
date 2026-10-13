import 'dart:convert';
import 'dart:ffi';
import 'dart:io';
import 'dart:isolate';

import 'package:ffi/ffi.dart';

import 'library_api.dart';

typedef _CallNative = Pointer<Utf8> Function(
  Pointer<Uint8>,
  Size,
  Pointer<Uint8>,
  Size,
);
typedef _CallDart = Pointer<Utf8> Function(
  Pointer<Uint8>,
  int,
  Pointer<Uint8>,
  int,
);
typedef _FreeNative = Void Function(Pointer<Utf8>);
typedef _FreeDart = void Function(Pointer<Utf8>);

// One long-lived worker serializes commands, keeps the UI thread responsive,
// and loads the Rust library once. No HTTP connection or desktop server is used.
class NativeLibrary implements LibraryApi {
  NativeLibrary._(this._worker, this._commands);
  final Isolate _worker;
  final SendPort _commands;
  bool _closed = false;
  final Set<ReceivePort> _replies = {};

  static Future<NativeLibrary> open(
    String database, {
    String? libraryPath,
  }) async {
    final ready = ReceivePort();
    final worker = await Isolate.spawn(_nativeWorker, [
      ready.sendPort,
      database,
      libraryPath,
    ]);
    final result = await ready.first;
    ready.close();
    if (result is! SendPort) {
      worker.kill();
      throw LibraryException(result.toString());
    }
    return NativeLibrary._(worker, result);
  }

  @override
  Future<dynamic> command(
    String name, [
    Map<String, dynamic> args = const {},
  ]) async {
    if (_closed) throw const LibraryException('The local library is closed.');
    final reply = ReceivePort();
    final request = jsonEncode({'command': name, 'args': args});
    if (utf8.encode(request).length > 10 * 1024 * 1024) {
      reply.close();
      throw const LibraryException(
        'This request exceeds the 10 MiB import limit.',
      );
    }
    try {
      _replies.add(reply);
      _commands.send([reply.sendPort, request]);
      final envelope =
          jsonDecode(await reply.first as String) as Map<String, dynamic>;
      if (envelope.containsKey('error')) {
        throw LibraryException(envelope['error'].toString());
      }
      return envelope['data'];
    } finally {
      _replies.remove(reply);
      reply.close();
    }
  }

  @override
  void close() {
    if (!_closed) {
      _closed = true;
      for (final reply in _replies) {
        reply.sendPort.send(
          jsonEncode({'error': 'The local library is closed.'}),
        );
      }
      _worker.kill(priority: Isolate.beforeNextEvent);
    }
  }
}

void _nativeWorker(List<dynamic> initialization) async {
  final ready = initialization[0] as SendPort;
  final database = initialization[1] as String;
  final override = initialization[2] as String?;
  try {
    final library = DynamicLibrary.open(
      override ??
          (Platform.isAndroid
              ? 'libresearch_mobile.so'
              : Platform.isMacOS
              ? 'libresearch_mobile.dylib'
              : Platform.isWindows
              ? 'research_mobile.dll'
              : 'libresearch_mobile.so'),
    );
    final version = library.lookupFunction<Uint32 Function(), int Function()>(
      'research_abi_version',
    );
    if (version() != 1) {
      throw const LibraryException(
        'Unsupported native core version. Rebuild the app.',
      );
    }
    final call = library.lookupFunction<_CallNative, _CallDart>(
      'research_call',
    );
    final release = library.lookupFunction<_FreeNative, _FreeDart>(
      'research_free',
    );
    final commands = ReceivePort();
    ready.send(commands.sendPort);
    await for (final message in commands) {
      final reply = message[0] as SendPort;
      final request = message[1] as String;
      final pathBytes = utf8.encode(database);
      final requestBytes = utf8.encode(request);
      final path = database.toNativeUtf8();
      final body = request.toNativeUtf8();
      Pointer<Utf8> output = nullptr;
      try {
        output = call(
          path.cast(),
          pathBytes.length,
          body.cast(),
          requestBytes.length,
        );
        if (output == nullptr) {
          throw const LibraryException('Native core returned no response.');
        }
        reply.send(output.toDartString());
      } catch (error) {
        reply.send(jsonEncode({'error': error.toString()}));
      } finally {
        if (output != nullptr) release(output);
        malloc.free(path);
        malloc.free(body);
      }
    }
  } catch (error) {
    ready.send('Cannot load the native research core: $error');
  }
}
