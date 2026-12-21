String hostedEventArenaFormatId(
  Map<String, dynamic>? enums, [
  Map<String, dynamic>? catalog,
]) {
  final fromEnums =
      (enums?['hosted_event_arena_format'] as String?)?.trim() ?? '';
  if (fromEnums.isNotEmpty) return fromEnums;
  return (catalog?['hosted_event_arena_format'] as String?)?.trim() ?? '';
}

bool tournamentFormatIsArena(
  String formatId,
  Map<String, dynamic>? enums, [
  Map<String, dynamic>? catalog,
]) {
  final fid = formatId.trim();
  if (fid.isEmpty) return false;
  final arenaId = hostedEventArenaFormatId(enums, catalog);
  return arenaId.isNotEmpty && fid == arenaId;
}

int arenaRemainingMs(String? arenaEndsAt) {
  final raw = (arenaEndsAt ?? '').trim();
  if (raw.isEmpty) return 0;
  final end = DateTime.tryParse(raw);
  if (end == null) return 0;
  return end
      .toUtc()
      .difference(DateTime.now().toUtc())
      .inMilliseconds
      .clamp(0, 1 << 31);
}

bool arenaClockActive(String? arenaEndsAt) => arenaRemainingMs(arenaEndsAt) > 0;

String formatArenaClock(
  String? arenaEndsAt, {
  required String daysLabel,
  required String hoursLabel,
  required String minutesLabel,
  required String secondsLabel,
}) {
  final days = daysLabel.trim();
  final hours = hoursLabel.trim();
  final minutes = minutesLabel.trim();
  final seconds = secondsLabel.trim();
  if (days.isEmpty || hours.isEmpty || minutes.isEmpty || seconds.isEmpty) {
    return '';
  }
  final ms = arenaRemainingMs(arenaEndsAt);
  if (ms <= 0) return '';
  final totalSec = (ms + 999) ~/ 1000;
  final dayCount = totalSec ~/ 86400;
  final hourCount = (totalSec % 86400) ~/ 3600;
  final minuteCount = (totalSec % 3600) ~/ 60;
  final secondCount = totalSec % 60;
  final parts = <String>[];
  if (dayCount > 0) parts.add('$dayCount $days');
  if (dayCount > 0 || hourCount > 0) parts.add('$hourCount $hours');
  parts.add('$minuteCount $minutes');
  parts.add('${secondCount.toString().padLeft(2, '0')} $seconds');
  return parts.join(' ');
}
