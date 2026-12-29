/// Holds a cup invite referrer from a share URL query `ref`.
class CupInviteRef {
  static String pending = '';

  static void remember(String? raw) {
    final next = (raw ?? '').trim();
    if (next.isEmpty) return;
    pending = next;
  }

  static String peek() {
    return pending.trim();
  }

  static String take() {
    final value = pending.trim();
    pending = '';
    return value;
  }

  static void clear() {
    pending = '';
  }
}
