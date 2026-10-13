import 'package:flutter/material.dart';

const background = Color(0xff090d19);
const panel = Color(0xff121a2b);
const cyan = Color(0xff79e1f1);
const violet = Color(0xffb5a7ff);
const muted = Color(0xff99a8c2);

ThemeData researchTheme() => ThemeData(
  useMaterial3: true,
  brightness: Brightness.dark,
  colorScheme: ColorScheme.fromSeed(
    seedColor: cyan,
    brightness: Brightness.dark,
    primary: cyan,
    secondary: violet,
    surface: panel,
  ),
  scaffoldBackgroundColor: background,
  appBarTheme: const AppBarTheme(
    backgroundColor: background,
    surfaceTintColor: Colors.transparent,
    elevation: 0,
  ),
  cardTheme: CardThemeData(
    color: panel,
    elevation: 0,
    margin: const EdgeInsets.only(bottom: 12),
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(18),
      side: const BorderSide(color: Color(0xff253147)),
    ),
  ),
  inputDecorationTheme: InputDecorationThemeData(
    filled: true,
    fillColor: const Color(0xff0d1424),
    border: OutlineInputBorder(
      borderRadius: BorderRadius.circular(14),
      borderSide: const BorderSide(color: Color(0xff28344b)),
    ),
    enabledBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(14),
      borderSide: const BorderSide(color: Color(0xff28344b)),
    ),
    contentPadding: const EdgeInsets.symmetric(horizontal: 15, vertical: 16),
  ),
  navigationBarTheme: const NavigationBarThemeData(
    backgroundColor: Color(0xff0d1424),
    indicatorColor: Color(0xff1b3846),
    height: 74,
  ),
  filledButtonTheme: FilledButtonThemeData(
    style: FilledButton.styleFrom(
      foregroundColor: const Color(0xff08212e),
      backgroundColor: cyan,
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 15),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(13)),
    ),
  ),
  snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
);
