/// Session join codes for private Official cups. Empty until the player opens a cup by code.
class OfficialJoinCodes {
  OfficialJoinCodes._();

  static final Map<String, String> _byId = <String, String>{};

  static void remember(String tournamentId, String code) {
    final id = tournamentId.trim();
    final join = code.trim().toUpperCase();
    if (id.isEmpty || join.isEmpty) return;
    _byId[id] = join;
  }

  static String of(String tournamentId) {
    return (_byId[tournamentId.trim()] ?? '').trim().toUpperCase();
  }

  static Uri withCode(Uri uri, String tournamentId) {
    final code = of(tournamentId);
    if (code.isEmpty) return uri;
    final next = Map<String, String>.from(uri.queryParameters);
    next['code'] = code;
    return uri.replace(queryParameters: next);
  }
}
