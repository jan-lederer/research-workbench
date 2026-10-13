import 'package:flutter/material.dart';

import '../core/theme.dart';

class BlankState extends StatelessWidget {
  const BlankState({
    super.key,
    required this.title,
    required this.description,
    this.action,
  });
  final String title, description;
  final Widget? action;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 45, horizontal: 20),
    child: Column(
      children: [
        Container(
          width: 76,
          height: 76,
          decoration: BoxDecoration(
            color: cyan.withValues(alpha: .07),
            borderRadius: BorderRadius.circular(25),
            border: Border.all(color: cyan.withValues(alpha: .18)),
          ),
          child: const Icon(Icons.auto_awesome_outlined, color: cyan, size: 30),
        ),
        const SizedBox(height: 23),
        Text(
          title,
          textAlign: TextAlign.center,
          style: const TextStyle(fontSize: 21, fontWeight: FontWeight.w600),
        ),
        const SizedBox(height: 11),
        Text(
          description,
          textAlign: TextAlign.center,
          style: const TextStyle(color: muted, height: 1.7),
        ),
        if (action != null) ...[const SizedBox(height: 23), action!],
      ],
    ),
  );
}

void reportError(BuildContext context, Object error) =>
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(error.toString()),
        duration: const Duration(seconds: 6),
      ),
    );

class MiniTag extends StatelessWidget {
  const MiniTag(this.text, {super.key, this.color = violet});
  final String text;
  final Color color;
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
    decoration: BoxDecoration(
      color: color.withValues(alpha: .09),
      borderRadius: BorderRadius.circular(7),
      border: Border.all(color: color.withValues(alpha: .15)),
    ),
    child: Text(text, style: TextStyle(color: color, fontSize: 10)),
  );
}
