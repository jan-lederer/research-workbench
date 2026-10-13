abstract interface class LibraryApi {
  Future<dynamic> command(String name, [Map<String, dynamic> args = const {}]);
  void close();
}

class LibraryException implements Exception {
  const LibraryException(this.message);
  final String message;
  @override
  String toString() => message;
}
