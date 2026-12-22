import 'package:dama_mobile/core/types/play_rail_chrome.dart';

String boardSizeChromeLabel(int size, PlayRailChrome chrome) {
  if (size == 8) return chrome.boardSize8Label.trim();
  if (size == 10) return chrome.boardSize10Label.trim();
  return '';
}
