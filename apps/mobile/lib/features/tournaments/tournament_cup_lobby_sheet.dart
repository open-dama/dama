import 'dart:async';
import 'dart:convert';

import 'package:dama_mobile/core/cup_lifecycle.dart';
import 'package:dama_mobile/core/lib/competition_arena.dart';
import 'package:dama_mobile/core/lib/est_prize_share.dart';
import 'package:dama_mobile/core/types/prize_pool_lines.dart';
import 'package:dama_mobile/core/network/api_config.dart';
import 'package:dama_mobile/core/types/arena_standing.dart';
import 'package:dama_mobile/core/theme/dama_theme.dart';
import 'package:dama_mobile/core/ui/shimmer_skeletons.dart';
import 'package:dama_mobile/core/ui/skip_pagination_bar.dart';
import 'package:dama_mobile/features/leaderboard/leaderboard_cubit.dart'
    show SkipMeta;
import 'package:dama_mobile/core/types/events.dart';
import 'package:dama_mobile/core/types/events_player_chrome.dart';
import 'package:dama_mobile/core/types/tournament.dart';
import 'package:dama_mobile/core/types/tournaments_player_chrome.dart';
import 'package:dama_mobile/core/errors/api_user_message.dart';
import 'package:dama_mobile/features/events/community_player_chrome_soft.dart';
import 'package:dama_mobile/features/events/hosting_organizer_chrome_soft.dart';
import 'package:dama_mobile/features/events/event_standings.dart';
import 'package:dama_mobile/features/tournaments/official_join_code.dart';
import 'package:dama_mobile/features/tournaments/tournament_report_dialog.dart';
import 'package:dama_mobile/features/auth/auth_cubit.dart';
import 'package:dama_mobile/features/campaign/cup_campaign_lobby_strip.dart';
import 'package:dama_mobile/features/home/arena_win_rewards_card.dart';
import 'package:dama_mobile/features/notifications/notification_inbox_live.dart';
import 'package:dama_mobile/core/prefs/play_session_store.dart';
import 'package:dama_mobile/features/game/match_board_page.dart';
import 'package:dama_mobile/features/game/matchmaking_realtime.dart';
import 'package:dama_mobile/features/game/spectate_page.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:http/http.dart' as http;

enum _CheckInWindowState { open, notOpen, closed, none }

_CheckInWindowState _checkInWindow(RestTournament? t) {
  if (t == null) return _CheckInWindowState.none;
  final opens = (t.checkInOpensAt ?? '').trim();
  final closes = (t.checkInClosesAt ?? '').trim();
  if (opens.isEmpty && closes.isEmpty) return _CheckInWindowState.open;
  final now = DateTime.now().toUtc();
  if (opens.isNotEmpty) {
    final o = DateTime.tryParse(opens);
    if (o != null && now.isBefore(o)) return _CheckInWindowState.notOpen;
  }
  if (closes.isNotEmpty) {
    final c = DateTime.tryParse(closes);
    if (c != null && now.isAfter(c)) return _CheckInWindowState.closed;
  }
  return _CheckInWindowState.open;
}

bool _cupStarted(RestTournament? t) => (t?.startedAt ?? '').trim().isNotEmpty;

bool _apiSkipMetaReady(Map<String, dynamic> meta) {
  if (meta['skip'] is! num || (meta['skip'] as num).toInt() < 0) return false;
  if (meta['limit'] is! num || (meta['limit'] as num).toInt() < 1) return false;
  if (meta['total'] is! num || (meta['total'] as num).toInt() < 0) return false;
  if (meta['page'] is! num || (meta['page'] as num).toInt() < 1) return false;
  if (meta['total_pages'] is! num || (meta['total_pages'] as num).toInt() < 0) {
    return false;
  }
  if (meta['has_more'] is! bool) return false;
  final summary = (meta['page_summary'] as String?)?.trim() ?? '';
  final next = (meta['next_action_label'] as String?)?.trim() ?? '';
  return summary.isNotEmpty && next.isNotEmpty;
}

/// Prefer server chrome `error` body (writeTournamentsPlayerErr); else fallback.
/// Scrubs Event-sport API text (web cupLobbyPlayerErrMsg / join-error parity).
String _playerApiErrSnack(http.Response res, String fallback) {
  try {
    final decoded = jsonDecode(res.body);
    if (decoded is Map && decoded['error'] is String) {
      var msg = (decoded['error'] as String).trim();
      if (msg.startsWith('{') || msg.startsWith('[')) msg = '';
      if (msg.isNotEmpty) {
        final scrubbed = softCommunityJoinStatusMessage(msg);
        return scrubbed.isNotEmpty ? scrubbed : fallback.trim();
      }
    }
  } catch (_) {}
  return softCommunityLoadFailed(fallback);
}

TournamentBracketMatch? _pickNextMatch(
  List<TournamentBracketMatch> bracket,
  String userId,
) {
  final id = userId.trim();
  if (id.isEmpty) return null;
  final mine = bracket
      .where(
        (m) =>
            !m.isBye &&
            ((m.playerAId ?? '').trim() == id ||
                (m.playerBId ?? '').trim() == id) &&
            (m.finishedAt ?? '').trim().isEmpty,
      )
      .toList()
    ..sort((a, b) {
      if (a.roundIndex != b.roundIndex) {
        return a.roundIndex.compareTo(b.roundIndex);
      }
      return a.matchIndex.compareTo(b.matchIndex);
    });
  return mine.isEmpty ? null : mine.first;
}

Future<void> showTournamentCupLobbySheet(
  BuildContext context, {
  required String tournamentId,
  required String accessToken,
  required TournamentsPlayerChrome chrome,
  ApiConfig? config,
  void Function(RestTournament tournament)? onLateJoin,
}) async {
  final id = tournamentId.trim();
  if (id.isEmpty || !chrome.isReady) return;
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: damaColorsOf(context).card,
    builder: (ctx) => _TournamentCupLobbySheet(
      tournamentId: id,
      accessToken: accessToken,
      chrome: chrome,
      config: config ?? ApiConfig.defaults,
      onLateJoin: onLateJoin,
    ),
  );
}

class _TournamentCupLobbySheet extends StatefulWidget {
  const _TournamentCupLobbySheet({
    required this.tournamentId,
    required this.accessToken,
    required this.chrome,
    required this.config,
    this.onLateJoin,
  });

  final String tournamentId;
  final String accessToken;
  final TournamentsPlayerChrome chrome;
  final ApiConfig config;
  final void Function(RestTournament tournament)? onLateJoin;

  @override
  State<_TournamentCupLobbySheet> createState() =>
      _TournamentCupLobbySheetState();
}

class _TournamentCupLobbySheetState extends State<_TournamentCupLobbySheet> {
  RestTournament? _tournament;
  List<TournamentRosterEntry> _entries = const [];
  List<TournamentRosterEntry> _placedEntries = const [];
  SkipMeta? _rosterMeta;
  SkipMeta? _placedMeta;
  int _rosterSkip = 0;
  int _placedSkip = 0;
  bool _rosterSoftFetching = false;
  bool _placedSoftFetching = false;
  List<TournamentBracketMatch> _bracket = const [];
  List<HostedStandingRow> _standings = const [];
  List<ArenaStandingRow> _arenaStandings = const [];
  EventsCatalog? _catalog;
  Map<String, dynamic>? _platformEnums;
  bool _usesStandingsTable = false;
  bool _isArena = false;
  bool _arenaQueued = false;
  bool _arenaQueueBusy = false;
  bool _loading = true;
  bool _checkInBusy = false;
  bool _readyBusy = false;
  bool _startGameBusy = false;
  String? _loadError;
  Timer? _pollTimer;
  Timer? _startWatch;
  StreamSubscription<void>? _live;
  String _autoOpenedGameId = '';
  MatchmakingRealtimeController? _mm;

  /// Stop poll/setState while the sheet exit animation runs (web close-flicker parity).
  bool _closing = false;

  Map<String, String> get _headers => {
        'Authorization': 'Bearer ${widget.accessToken}',
        'Content-Type': 'application/json',
      };

  @override
  void initState() {
    super.initState();
    unawaited(_load());
    _startPoll();
    // Cup points and standings land after the board ends. Reload on that ping.
    _live = NotificationInboxLive.changes.listen((_) {
      if (!mounted || _closing) return;
      unawaited(_load(silent: true));
    });
    _startWatch = Timer.periodic(const Duration(milliseconds: 1500), (_) {
      if (!mounted || _closing || _loading || _autoOpenedGameId.isNotEmpty) {
        return;
      }
      unawaited(_load(silent: true));
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final next = MatchmakingRealtimeScope.maybeOf(context);
    if (identical(next, _mm)) return;
    _mm?.removeListener(_onMatchRealtime);
    _mm = next;
    _mm?.addListener(_onMatchRealtime);
    _onMatchRealtime();
  }

  @override
  void dispose() {
    _mm?.removeListener(_onMatchRealtime);
    _pollTimer?.cancel();
    _startWatch?.cancel();
    unawaited(_live?.cancel());
    super.dispose();
  }

  void _onMatchRealtime() {
    if (!mounted || _closing) return;
    final gid = (_mm?.enteringGameId ?? '').trim();
    final cup = (_mm?.enteringCupId ?? '').trim();
    if (gid.isEmpty) return;
    if (cup.isNotEmpty && cup != widget.tournamentId.trim()) return;
    if (cup.isEmpty) {
      unawaited(_load(silent: true));
      return;
    }
    _queueAutoOpen(gid);
  }

  void _queueAutoOpen(String gameId) {
    final gid = gameId.trim();
    if (gid.isEmpty || gid == _autoOpenedGameId) return;
    _autoOpenedGameId = gid;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _openBoard(gid);
    });
  }

  void _startPoll() {
    _pollTimer?.cancel();
    final ms = widget.chrome.lobbyPollIntervalMsInt;
    if (ms <= 0) return;
    _pollTimer = Timer.periodic(Duration(milliseconds: ms), (_) {
      if (!mounted || _closing || _loading) return;
      unawaited(_load(silent: true));
    });
  }

  void _beginClose() {
    if (_closing) return;
    _closing = true;
    _pollTimer?.cancel();
    _startWatch?.cancel();
  }

  Future<void> _load({bool silent = false}) async {
    if (_closing) return;
    if (!silent) {
      setState(() {
        _loading = true;
        _loadError = null;
      });
    }
    try {
      final base = widget.config.restUrl;
      final id = widget.tournamentId;
      final results = await Future.wait([
        http.get(
          OfficialJoinCodes.withCode(Uri.parse('$base/tournaments/$id'), id),
          headers: _headers,
        ),
        http.get(
          OfficialJoinCodes.withCode(
            Uri.parse('$base/tournaments/$id/bracket'),
            id,
          ),
          headers: _headers,
        ),
      ]);
      if (!mounted || _closing) return;
      if (results[0].statusCode >= 300) {
        if (silent) return;
        setState(() {
          _loading = false;
          _loadError = softCommunityLoadFailed(widget.chrome.loadFailed);
        });
        return;
      }
      final detailBody =
          jsonDecode(results[0].body) as Map<String, dynamic>? ?? {};
      final tMap = detailBody['tournament'];
      RestTournament? t;
      if (tMap is Map<String, dynamic>) {
        t = RestTournament.fromJson(tMap);
      }
      List<TournamentBracketMatch> bracket = const [];
      if (results[1].statusCode < 300) {
        final bBody =
            jsonDecode(results[1].body) as Map<String, dynamic>? ?? {};
        bracket = (bBody['bracket'] as List<dynamic>? ?? const [])
            .whereType<Map<String, dynamic>>()
            .map(TournamentBracketMatch.fromJson)
            .toList();
      }
      var standings = const <HostedStandingRow>[];
      var usesTable = false;
      EventsCatalog? catalog;
      Map<String, dynamic>? enums;
      var arenaStandings = const <ArenaStandingRow>[];
      var isArena = false;
      if (t != null) {
        final enumRes = await http.get(
          Uri.parse('${widget.config.restUrl}/platform/enums'),
          headers: _headers,
        );
        if (enumRes.statusCode < 300) {
          enums = jsonDecode(enumRes.body) as Map<String, dynamic>? ?? {};
        }
        isArena = tournamentFormatIsArena(t.formatId, enums);
      }
      if (t != null && _cupStarted(t)) {
        if (isArena) {
          final arRes = await http.get(
            OfficialJoinCodes.withCode(
              Uri.parse(
                '${widget.config.restUrl}/tournaments/$id/arena/standings',
              ),
              id,
            ),
            headers: _headers,
          );
          if (arRes.statusCode < 300) {
            final arBody =
                jsonDecode(arRes.body) as Map<String, dynamic>? ?? {};
            arenaStandings = (arBody['standings'] as List<dynamic>? ?? const [])
                .whereType<Map<String, dynamic>>()
                .map(ArenaStandingRow.fromJson)
                .toList();
          }
        } else {
          final catRes = await http.get(
            Uri.parse('${widget.config.restUrl}/events/catalog'),
            headers: _headers,
          );
          if (catRes.statusCode < 300) {
            final catBody =
                jsonDecode(catRes.body) as Map<String, dynamic>? ?? {};
            catalog = EventsCatalog.fromJson(catBody);
            final ko =
                (catBody['hosted_event_knockout_format'] as String?)?.trim() ??
                    '';
            final fid = (t.formatId).trim();
            usesTable = fid.isNotEmpty && (ko.isEmpty || fid != ko);
          }
          // KO hides the standings table, but score_share / dual_purse still need Pts for est. share.
          final mode = t.prizePayoutMode.trim();
          final scoreMode =
              (enums?['competition_payout_mode_score_share'] as String?)
                      ?.trim() ??
                  '';
          final dualMode =
              (enums?['competition_payout_mode_dual_purse'] as String?)
                      ?.trim() ??
                  '';
          final needsStandingsPts =
              (scoreMode.isNotEmpty && mode == scoreMode) ||
                  (dualMode.isNotEmpty && mode == dualMode);
          if (usesTable || needsStandingsPts) {
            final stRes = await http.get(
              OfficialJoinCodes.withCode(
                Uri.parse('${widget.config.restUrl}/tournaments/$id/standings'),
                id,
              ),
              headers: _headers,
            );
            if (stRes.statusCode < 300) {
              final stBody =
                  jsonDecode(stRes.body) as Map<String, dynamic>? ?? {};
              standings = (stBody['standings'] as List<dynamic>? ?? const [])
                  .whereType<Map<String, dynamic>>()
                  .map(HostedStandingRow.fromJson)
                  .toList();
            }
          }
        }
      }
      if (!mounted) return;
      setState(() {
        _tournament = t;
        _bracket = bracket;
        _standings = standings;
        _arenaStandings = arenaStandings;
        _catalog = catalog;
        _platformEnums = enums;
        _isArena = isArena;
        _usesStandingsTable = usesTable;
        _arenaQueued = t?.viewerArenaQueued ?? false;
        _loading = false;
      });
      _maybeAutoOpenBoard(bracket);
      unawaited(_loadRosterPage(silent: silent));
      if (_showPlacedFallback(t)) {
        unawaited(_loadPlacedPage(silent: silent));
      }
    } catch (_) {
      if (!mounted) return;
      if (silent) return;
      setState(() {
        _loading = false;
        _loadError = softCommunityLoadFailed(widget.chrome.loadFailed);
      });
    }
  }

  bool _showPlacedFallback(RestTournament? t) {
    if (t == null || !_cupStarted(t)) return false;
    if (_isArena || _usesStandingsTable) return false;
    return (t.finishedAt ?? '').trim().isNotEmpty;
  }

  Future<void> _loadRosterPage({int? skip, bool silent = false}) async {
    final limit = widget.chrome.listPageSizeInt;
    if (limit < 1) return;
    final nextSkip = skip ?? _rosterSkip;
    if (skip != null) _rosterSkip = nextSkip;
    if (!silent && mounted) setState(() => _rosterSoftFetching = true);
    try {
      final res = await http.get(
        OfficialJoinCodes.withCode(
          Uri.parse(
            '${widget.config.restUrl}/tournaments/${widget.tournamentId}/entries',
          ).replace(queryParameters: {'skip': '$nextSkip', 'limit': '$limit'}),
          widget.tournamentId,
        ),
        headers: _headers,
      );
      if (!mounted || _closing) return;
      if (res.statusCode >= 300) {
        if (mounted) setState(() => _rosterSoftFetching = false);
        return;
      }
      final body = jsonDecode(res.body) as Map<String, dynamic>;
      final metaRaw = body['meta'];
      if (metaRaw is! Map<String, dynamic> || !_apiSkipMetaReady(metaRaw)) {
        if (mounted) setState(() => _rosterSoftFetching = false);
        return;
      }
      if (body['entries'] is! List) {
        if (mounted) setState(() => _rosterSoftFetching = false);
        return;
      }
      final list = (body['entries'] as List<dynamic>)
          .whereType<Map<String, dynamic>>()
          .map(TournamentRosterEntry.fromJson)
          .toList();
      final meta = SkipMeta.fromJson(metaRaw);
      setState(() {
        _entries = list;
        _rosterMeta = meta;
        _rosterSkip = nextSkip;
        _rosterSoftFetching = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _rosterSoftFetching = false);
    }
  }

  Future<void> _loadPlacedPage({int? skip, bool silent = false}) async {
    final limit = widget.chrome.listPageSizeInt;
    if (limit < 1) return;
    final nextSkip = skip ?? _placedSkip;
    if (skip != null) _placedSkip = nextSkip;
    if (!silent && mounted) setState(() => _placedSoftFetching = true);
    try {
      final res = await http.get(
        OfficialJoinCodes.withCode(
          Uri.parse(
            '${widget.config.restUrl}/tournaments/${widget.tournamentId}/entries',
          ).replace(
            queryParameters: {
              'skip': '$nextSkip',
              'limit': '$limit',
              'placed': '1',
            },
          ),
          widget.tournamentId,
        ),
        headers: _headers,
      );
      if (!mounted || _closing) return;
      if (res.statusCode >= 300) {
        if (mounted) setState(() => _placedSoftFetching = false);
        return;
      }
      final body = jsonDecode(res.body) as Map<String, dynamic>;
      final metaRaw = body['meta'];
      if (metaRaw is! Map<String, dynamic> || !_apiSkipMetaReady(metaRaw)) {
        if (mounted) setState(() => _placedSoftFetching = false);
        return;
      }
      if (body['entries'] is! List) {
        if (mounted) setState(() => _placedSoftFetching = false);
        return;
      }
      final list = (body['entries'] as List<dynamic>)
          .whereType<Map<String, dynamic>>()
          .map(TournamentRosterEntry.fromJson)
          .toList();
      final meta = SkipMeta.fromJson(metaRaw);
      setState(() {
        _placedEntries = list;
        _placedMeta = meta;
        _placedSkip = nextSkip;
        _placedSoftFetching = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _placedSoftFetching = false);
    }
  }

  void _maybeAutoOpenBoard(List<TournamentBracketMatch> bracket) {
    final uid = (context.read<AuthCubit>().state.userId ?? '').trim();
    if (uid.isEmpty) return;
    final next = _pickNextMatch(bracket, uid);
    final gid = (next?.gameId ?? '').trim();
    _queueAutoOpen(gid);
  }

  Future<void> _startMatchGame(TournamentBracketMatch match) async {
    setState(() => _startGameBusy = true);
    try {
      final res = await http.post(
        Uri.parse(
          '${widget.config.restUrl}/tournaments/${widget.tournamentId}/bracket/${match.id}/start-game',
        ),
        headers: _headers,
        body: '{}',
      );
      if (!mounted) return;
      if (res.statusCode >= 300) {
        final msg = _playerApiErrSnack(
          res,
          softCommunityLoadFailed(widget.chrome.loadFailed),
        );
        if (msg.isNotEmpty) {
          ScaffoldMessenger.of(
            context,
          ).showSnackBar(SnackBar(content: Text(msg)));
        }
        return;
      }
      final body = jsonDecode(res.body) as Map<String, dynamic>? ?? {};
      final gameId = (body['game_id'] as String?)?.trim() ??
          ((body['match'] is Map)
              ? ((body['match'] as Map)['game_id']?.toString().trim())
              : null);
      await _load(silent: true);
      if (!mounted) return;
      if (gameId != null && gameId.isNotEmpty) {
        _autoOpenedGameId = gameId;
        _openBoard(gameId);
      }
    } finally {
      if (mounted) setState(() => _startGameBusy = false);
    }
  }

  Future<void> _checkIn() async {
    setState(() => _checkInBusy = true);
    try {
      final res = await http.post(
        Uri.parse(
          '${widget.config.restUrl}/tournaments/${widget.tournamentId}/check-in',
        ),
        headers: _headers,
        body: '{}',
      );
      if (!mounted) return;
      if (res.statusCode >= 300) {
        // Web TournamentCupLobby parity: map error_key, never always "not open".
        var key = '';
        try {
          final decoded = jsonDecode(res.body);
          if (decoded is Map && decoded['error_key'] is String) {
            key = (decoded['error_key'] as String).trim();
          }
        } catch (_) {}
        final chrome = widget.chrome;
        final msg = key == 'err_check_in_not_open'
            ? softCommunityJoinStatusMessage(chrome.checkInNotOpen)
            : key == 'err_check_in_closed'
                ? softCommunityJoinStatusMessage(chrome.checkInClosed)
                : softCommunityLoadFailed(chrome.loadFailed).trim();
        if (msg.isNotEmpty) {
          ScaffoldMessenger.of(
            context,
          ).showSnackBar(SnackBar(content: Text(msg)));
        }
      } else {
        final ok = softCommunityJoinStatusMessage(widget.chrome.checkInSuccess);
        if (ok.isNotEmpty) {
          ScaffoldMessenger.of(
            context,
          ).showSnackBar(SnackBar(content: Text(ok)));
        }
        await _load();
      }
    } finally {
      if (mounted) setState(() => _checkInBusy = false);
    }
  }

  Future<void> _markReady(TournamentBracketMatch match) async {
    setState(() => _readyBusy = true);
    try {
      final res = await http.post(
        Uri.parse(
          '${widget.config.restUrl}/tournaments/${widget.tournamentId}/bracket/${match.id}/ready',
        ),
        headers: _headers,
        body: '{}',
      );
      if (!mounted) return;
      if (res.statusCode >= 300) {
        final msg = _playerApiErrSnack(
          res,
          softCommunityLoadFailed(widget.chrome.loadFailed),
        );
        if (msg.isNotEmpty) {
          ScaffoldMessenger.of(
            context,
          ).showSnackBar(SnackBar(content: Text(msg)));
        }
        return;
      }
      final body = jsonDecode(res.body) as Map<String, dynamic>? ?? {};
      final ok = softCommunityJoinStatusMessage(widget.chrome.readySuccess);
      if (ok.isNotEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(ok)));
      }
      final gameId = (body['game_id'] as String?)?.trim() ??
          ((body['match'] is Map)
              ? ((body['match'] as Map)['game_id']?.toString().trim())
              : null);
      await _load();
      if (!mounted) return;
      if (gameId != null && gameId.isNotEmpty) {
        _autoOpenedGameId = gameId;
        _openBoard(gameId);
      }
    } finally {
      if (mounted) setState(() => _readyBusy = false);
    }
  }

  Future<void> _openReport() async {
    final chrome = widget.chrome;
    final catalog = _catalog;
    if (!chrome.isReportReady ||
        catalog == null ||
        catalog.reportReasonCodes.isEmpty) {
      return;
    }
    final shellRes = await http.get(
      Uri.parse('${ApiConfig.baseUrl}/api/v1/public/events-player-chrome'),
    );
    if (!mounted) return;
    if (shellRes.statusCode >= 300) return;
    final shellMap = jsonDecode(shellRes.body) as Map<String, dynamic>? ?? {};
    final eventsChrome = EventsPlayerChrome.fromJson(shellMap);
    if (eventsChrome == null) return;
    final dialogContext = Navigator.of(context, rootNavigator: true).context;
    if (Navigator.of(context).canPop()) {
      Navigator.of(context).pop();
    }
    await showTournamentReportDialog(
      dialogContext,
      accessToken: widget.accessToken,
      tournamentId: widget.tournamentId,
      reasonCodes: catalog.reportReasonCodes,
      reasonLabels: catalog.reportReasonLabels,
      emptyValue: chrome.emptyValue,
      title: softCommunityReportTitle(chrome.reportTitle),
      reasonLabel: chrome.reportReasonLabel,
      noteLabel: chrome.reportNoteLabel,
      submitAction: chrome.reportSubmitAction,
      toastSent: chrome.reportToastSent,
      toastFailed: chrome.reportToastFailed,
      cancelAction: chrome.cancelAction,
      dialogShellMaxHeightRatio: eventsChrome.dialogShellMaxHeightRatio,
      dialogShellMaxWidth: eventsChrome.dialogShellMaxWidth,
      dialogShellInsetH: eventsChrome.dialogShellInsetH,
      dialogShellInsetV: eventsChrome.dialogShellInsetV,
      dialogShellLoadingHeight: eventsChrome.dialogShellLoadingHeight,
    );
  }

  Future<void> _joinArenaQueue() async {
    setState(() => _arenaQueueBusy = true);
    try {
      final res = await http.post(
        Uri.parse(
          '${widget.config.restUrl}/tournaments/${widget.tournamentId}/arena/queue',
        ),
        headers: _headers,
        body: '{}',
      );
      if (!mounted) return;
      if (res.statusCode >= 300) {
        var key = '';
        var apiErr = '';
        try {
          final decoded = jsonDecode(res.body);
          if (decoded is Map) {
            if (decoded['error_key'] is String) {
              key = (decoded['error_key'] as String).trim();
            }
            if (decoded['error'] is String) {
              apiErr = (decoded['error'] as String).trim();
              if (apiErr.startsWith('{') || apiErr.startsWith('[')) {
                apiErr = '';
              }
            }
          }
        } catch (_) {}
        final chrome = widget.chrome;
        // Never snack phone_kyc / age API English or JSON hybrids.
        if (key == 'phone_kyc' ||
            key == 'age_required' ||
            apiErr.toLowerCase().contains('verify your phone') ||
            apiErr.toLowerCase().contains('age verification')) {
          return;
        }
        final msg = key == 'toast_arena_queue_failed'
            ? (chrome.toastArenaQueueFailed.isNotEmpty
                ? softCommunityJoinStatusMessage(
                    chrome.toastArenaQueueFailed,
                  )
                : (apiErr.isNotEmpty
                    ? softCommunityJoinStatusMessage(apiErr)
                    : softCommunityLoadFailed(chrome.loadFailed)))
            : (apiErr.isNotEmpty
                ? softCommunityJoinStatusMessage(apiErr)
                : softCommunityLoadFailed(chrome.loadFailed));
        final shown = chromeOnlyUserMessage(msg);
        if (shown != null && shown.isNotEmpty) {
          ScaffoldMessenger.of(
            context,
          ).showSnackBar(SnackBar(content: Text(shown)));
        }
        return;
      }
      setState(() => _arenaQueued = true);
      final ok = softCommunityJoinStatusMessage(widget.chrome.arenaQueueDone);
      if (ok.isNotEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(ok)));
      }
      await _load(silent: true);
    } finally {
      if (mounted) setState(() => _arenaQueueBusy = false);
    }
  }

  Future<void> _leaveArenaQueue() async {
    setState(() => _arenaQueueBusy = true);
    try {
      final res = await http.post(
        Uri.parse(
          '${widget.config.restUrl}/tournaments/${widget.tournamentId}/arena/queue/leave',
        ),
        headers: _headers,
        body: '{}',
      );
      if (!mounted) return;
      if (res.statusCode >= 300) {
        var key = '';
        var apiErr = '';
        try {
          final decoded = jsonDecode(res.body);
          if (decoded is Map) {
            if (decoded['error_key'] is String) {
              key = (decoded['error_key'] as String).trim();
            }
            if (decoded['error'] is String) {
              apiErr = (decoded['error'] as String).trim();
              if (apiErr.startsWith('{') || apiErr.startsWith('[')) {
                apiErr = '';
              }
            }
          }
        } catch (_) {}
        final chrome = widget.chrome;
        if (key == 'phone_kyc' ||
            key == 'age_required' ||
            apiErr.toLowerCase().contains('verify your phone') ||
            apiErr.toLowerCase().contains('age verification')) {
          return;
        }
        final msg = key == 'toast_arena_queue_failed'
            ? (chrome.toastArenaQueueFailed.isNotEmpty
                ? softCommunityJoinStatusMessage(
                    chrome.toastArenaQueueFailed,
                  )
                : (apiErr.isNotEmpty
                    ? softCommunityJoinStatusMessage(apiErr)
                    : softCommunityLoadFailed(chrome.loadFailed)))
            : (apiErr.isNotEmpty
                ? softCommunityJoinStatusMessage(apiErr)
                : softCommunityLoadFailed(chrome.loadFailed));
        final shown = chromeOnlyUserMessage(msg);
        if (shown != null && shown.isNotEmpty) {
          ScaffoldMessenger.of(
            context,
          ).showSnackBar(SnackBar(content: Text(shown)));
        }
        return;
      }
      setState(() => _arenaQueued = false);
      final ok = softCommunityJoinStatusMessage(widget.chrome.arenaLeftBlurb);
      if (ok.isNotEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(ok)));
      }
      await _load(silent: true);
    } finally {
      if (mounted) setState(() => _arenaQueueBusy = false);
    }
  }

  String? _estPrizeShareLine(RestTournament? t, String myUserId) {
    if (t == null) return null;
    final chrome = widget.chrome;
    final poolLines = restTournamentPrizePoolLines(
      t,
      PrizePoolCardLabels.fromTournaments(chrome),
    );
    if (poolLines.isEmpty || t.prizePayoutMode.trim().isEmpty) return null;
    if (chrome.estPrizeShareLabel.trim().isEmpty ||
        chrome.estPrizeShareBlurb.trim().isEmpty) {
      return null;
    }
    final enums = _platformEnums;
    if (enums == null) return null;
    final placesMode =
        (enums['competition_payout_mode_places_percent'] as String?)?.trim() ??
            '';
    final scoreMode =
        (enums['competition_payout_mode_score_share'] as String?)?.trim() ?? '';
    final dualMode =
        (enums['competition_payout_mode_dual_purse'] as String?)?.trim() ?? '';
    final dualPlacePursePercent = double.tryParse(
      (enums['competition_dual_purse_place_percent'] as String?)?.trim() ?? '',
    );
    double? myPoints;
    var totalPoints = 0.0;
    if (_isArena) {
      for (final r in _arenaStandings) {
        final pts = r.arenaPoints;
        if (!pts.isFinite || pts <= 0) continue;
        totalPoints += pts;
        if (r.userId.trim() == myUserId) myPoints = pts;
      }
    } else {
      for (final r in _standings) {
        final pts = r.points.toDouble();
        if (!pts.isFinite || pts <= 0) continue;
        totalPoints += pts;
        if (r.userId.trim() == myUserId) myPoints = pts;
      }
    }
    int? placement = t.viewerPlacement;
    if (placement == null && _isArena) {
      final arenaIdx = _arenaStandings.indexWhere(
        (r) => r.userId.trim() == myUserId,
      );
      if (arenaIdx >= 0) {
        placement = _arenaStandings[arenaIdx].placement;
      }
    }
    if (placement == null && !_isArena) {
      for (final r in _standings) {
        if (r.userId.trim() == myUserId && r.placement != null) {
          placement = r.placement;
          break;
        }
      }
    }
    final amount = computeEstPrizeShare(
      mode: t.prizePayoutMode,
      placesMode: placesMode,
      scoreMode: scoreMode,
      dualMode: dualMode,
      dualPlacePursePercent: dualPlacePursePercent,
      potNow: t.prizePoolNow,
      myPoints: myPoints,
      totalPoints: totalPoints > 0 ? totalPoints : null,
      myPlacement: placement,
      placePercents: t.prizePlacePercents,
    );
    if (amount == null) return null;
    final line = formatEstPrizeShareLine(
      label: chrome.estPrizeShareLabel.trim(),
      amount: amount,
      currency: (t.prizePoolCurrency ?? '').trim(),
      amountCurrencySeparator: chrome.amountCurrencySeparator,
      metaSeparator: chrome.metaSeparator,
    );
    if (line == null) return null;
    return '$line - ${softCommunityEstPrizeShareBlurb(chrome.estPrizeShareBlurb)}';
  }

  void _leaveLobbyThen(void Function(NavigatorState nav) next) {
    final nav = Navigator.of(context);
    final route = ModalRoute.of(context);
    // Pop only this lobby. If match_found already pushed the board, popping
    // would remove the started game and leave-pause would freeze it.
    if (route != null && route.isCurrent && nav.canPop()) nav.pop();
    next(nav);
  }

  void _openBoard(String gameId) {
    final gid = gameId.trim();
    if (gid.isEmpty) return;
    if (PlaySessionStore.instance.boardOpenOrOpening(gid)) {
      final route = ModalRoute.of(context);
      final nav = Navigator.of(context);
      if (route != null && route.isCurrent && nav.canPop()) nav.pop();
      return;
    }
    if (!PlaySessionStore.instance.claimOpeningBoard(gid)) return;
    _leaveLobbyThen((nav) {
      nav
          .push(
        MaterialPageRoute<void>(
          builder: (_) => MatchBoardPage(
            accessToken: widget.accessToken,
            gameId: gid,
            mode: 'pvp',
          ),
        ),
      )
          .whenComplete(() {
        PlaySessionStore.instance.clearOpeningBoard(gid);
        _mm?.clearEnteringMatch();
      });
    });
  }

  @override
  Widget build(BuildContext context) {
    final chrome = widget.chrome;
    final tokens = damaColorsOf(context);
    final empty = chrome.emptyValue.trim();
    final sep = chrome.metaSeparator;
    final myUserId = (context.read<AuthCubit>().state.userId ?? '').trim();
    final t = _tournament;
    final started = _cupStarted(t);
    final isArena = _isArena;
    final arenaActive = arenaClockActive(t?.arenaEndsAt);
    // Only server finished_at counts - timer expiry alone must not fake a finished cup.
    final arenaFinished =
        isArena && started && (t?.finishedAt ?? '').trim().isNotEmpty;
    final checkInState = _checkInWindow(t);
    final enrolled = t?.viewerEnrolled == true;
    final checkedIn = t?.viewerCheckedIn == true ||
        (t?.viewerCheckedInAt ?? '').trim().isNotEmpty;
    final pageSize = chrome.listPageSizeInt;
    final showPlacedFallback = _showPlacedFallback(t);
    final next = _pickNextMatch(_bracket, myUserId);
    final gameId = (next?.gameId ?? '').trim();
    final estShareLine = _estPrizeShareLine(t, myUserId);
    final lifecycleStatus = cupLifecycleStatusLabel(
      CupLifecycleFields(startedAt: t?.startedAt, finishedAt: t?.finishedAt),
      CupLifecycleLabelChrome(
        openLabel: chrome.filterLifecycleOpenLabel,
        liveLabel: chrome.filterLifecycleLiveLabel,
        finishedLabel: chrome.filterLifecycleFinishedLabel,
      ),
      fallback: (t?.statusLabel ?? t?.status ?? '').trim(),
    );

    bool myReady = false;
    bool oppReady = false;
    if (next != null && myUserId.isNotEmpty) {
      if ((next.playerAId ?? '').trim() == myUserId) {
        myReady = (next.playerAReadyAt ?? '').trim().isNotEmpty;
        oppReady = (next.playerBReadyAt ?? '').trim().isNotEmpty;
      } else if ((next.playerBId ?? '').trim() == myUserId) {
        myReady = (next.playerBReadyAt ?? '').trim().isNotEmpty;
        oppReady = (next.playerAReadyAt ?? '').trim().isNotEmpty;
      }
    }

    final h = MediaQuery.sizeOf(context).height * 0.92;

    if (isArena && !chrome.cupLobbyReadyForFormat(isArena: true)) {
      return PopScope(
        onPopInvokedWithResult: (didPop, _) {
          if (didPop) _beginClose();
        },
        child: SizedBox(
          height: h,
          child: Center(
            child: Text(softCommunityLobbyUnavailable(chrome.lobbyUnavailable)),
          ),
        ),
      );
    }

    return PopScope(
      onPopInvokedWithResult: (didPop, _) {
        if (didPop) _beginClose();
      },
      child: SizedBox(
        height: h,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 8, 8),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          isArena
                              ? softCommunityArenaLobbyTitle(
                                  chrome.arenaLobbyTitle,
                                )
                              : softCommunityLobbyTitle(chrome.lobbyTitle),
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                        if ((isArena
                                ? chrome.arenaLobbyBlurb
                                : chrome.lobbyBlurb)
                            .isNotEmpty)
                          Text(
                            isArena
                                ? softCommunityArenaLobbyBlurb(
                                    chrome.arenaLobbyBlurb,
                                  )
                                : softCommunityLobbyBlurb(chrome.lobbyBlurb),
                            style: TextStyle(
                              color: tokens.onSurfaceMuted,
                              fontSize: 12,
                            ),
                          ),
                        if ((t?.boardSizeLabel ?? '').trim().isNotEmpty &&
                            chrome.boardSizeLabel.trim().isNotEmpty)
                          Text(
                            '${chrome.boardSizeLabel.trim()}$sep${(t?.boardSizeLabel ?? '').trim()}',
                            style: TextStyle(
                              color: tokens.onSurfaceMuted,
                              fontSize: 12,
                            ),
                          ),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: () {
                      _beginClose();
                      Navigator.of(context).pop();
                    },
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
            ),
            const Divider(height: 1),
            Expanded(
              child: _loading
                  ? const Padding(
                      padding: EdgeInsets.all(16),
                      child: GameLobbySkeleton(),
                    )
                  : _loadError != null
                      ? Center(child: Text(_loadError!))
                      : ListView(
                          padding: const EdgeInsets.all(16),
                          children: [
                            Text(
                              (t?.title ?? '').trim().isNotEmpty
                                  ? t!.title.trim()
                                  : empty,
                              style: const TextStyle(
                                fontWeight: FontWeight.w600,
                                fontSize: 16,
                              ),
                            ),
                            if (lifecycleStatus.isNotEmpty)
                              Text(
                                lifecycleStatus,
                                style: TextStyle(color: tokens.onSurfaceMuted),
                              ),
                            if ((t?.sponsorLogoUrl ?? '').trim().isNotEmpty)
                              Padding(
                                padding:
                                    const EdgeInsets.only(top: 8, bottom: 4),
                                child: Image.network(
                                  (t?.sponsorLogoUrl ?? '').trim(),
                                  width: 40,
                                  height: 40,
                                  fit: BoxFit.cover,
                                  errorBuilder: (_, __, ___) =>
                                      const SizedBox.shrink(),
                                ),
                              ),
                            if ((t?.sponsorName ?? '').trim().isNotEmpty)
                              Text((t?.sponsorName ?? '').trim()),
                            if (estShareLine != null) ...[
                              const SizedBox(height: 6),
                              Text(
                                estShareLine,
                                style: TextStyle(
                                  fontSize: 12,
                                  color: tokens.brand,
                                ),
                              ),
                            ],
                            if (isArena)
                              ArenaWinRewardsCard(
                                accessToken: widget.accessToken,
                                config: widget.config,
                                compact: true,
                                entityKind: 'tournament',
                                entityId: widget.tournamentId,
                              ),
                            CupCampaignLobbyStrip(
                              accessToken: widget.accessToken,
                              config: widget.config,
                              entityKind: 'tournament',
                              entityId: widget.tournamentId,
                              shareUrl: ApiConfig.webOrigin.isEmpty
                                  ? ''
                                  : '${ApiConfig.webOrigin}/?view=tournaments&source=official&id=${Uri.encodeComponent(widget.tournamentId)}',
                              userId: myUserId,
                            ),
                            // Escrow opened (paid pot). Free/no-escrow finishes omit disputeWindowEndsAt.
                            if ((t?.prizeSettledAt ?? '')
                                .trim()
                                .isNotEmpty) ...[
                              const SizedBox(height: 6),
                              Text(
                                softCommunityJoinStatusMessage(
                                  chrome.prizeSettledBlurb,
                                ),
                                style: TextStyle(
                                  fontSize: 13,
                                  color: tokens.brand,
                                ),
                              ),
                            ] else if ((t?.disputeWindowEndsAt ?? '')
                                .trim()
                                .isNotEmpty) ...[
                              const SizedBox(height: 6),
                              Text(
                                softCommunityPrizePendingBlurb(
                                  chrome.prizePendingBlurb,
                                ),
                                style: TextStyle(
                                  fontSize: 13,
                                  color: tokens.onSurfaceMuted,
                                ),
                              ),
                            ],
                            if (!enrolled &&
                                t?.lateJoinAllowed == true &&
                                widget.onLateJoin != null) ...[
                              const SizedBox(height: 12),
                              FilledButton(
                                onPressed: () {
                                  final cup = t;
                                  if (cup == null) return;
                                  Navigator.of(context).pop();
                                  widget.onLateJoin!(cup);
                                },
                                child: Text(
                                  t?.isFree == true
                                      ? chrome.joinAction
                                      : (chrome.enrollAction.trim().isNotEmpty
                                          ? chrome.enrollAction
                                          : chrome.joinAction),
                                ),
                              ),
                            ],
                            if (enrolled &&
                                started &&
                                chrome.isReportReady &&
                                (_catalog?.reportReasonCodes.isNotEmpty ??
                                    false)) ...[
                              const SizedBox(height: 12),
                              OutlinedButton(
                                onPressed: _openReport,
                                child: Text(
                                  softHostingReportAction(chrome.reportAction),
                                ),
                              ),
                            ],
                            if (!started && enrolled) ...[
                              const SizedBox(height: 12),
                              if (softCommunityJoinStatusMessage(
                                chrome.checkInRequiredBlurb,
                              ).isNotEmpty)
                                Padding(
                                  padding: const EdgeInsets.only(bottom: 8),
                                  child: Text(
                                    softCommunityJoinStatusMessage(
                                      chrome.checkInRequiredBlurb,
                                    ),
                                    style: TextStyle(
                                      fontSize: 12,
                                      color: tokens.onSurfaceMuted,
                                    ),
                                  ),
                                ),
                              if (checkedIn)
                                Text(
                                  chrome.checkInDone,
                                  style: TextStyle(color: tokens.brand),
                                )
                              else if (checkInState ==
                                  _CheckInWindowState.notOpen)
                                Text(
                                  softCommunityJoinStatusMessage(
                                    chrome.checkInNotOpen,
                                  ),
                                  style:
                                      TextStyle(color: tokens.onSurfaceMuted),
                                )
                              else if (checkInState ==
                                  _CheckInWindowState.closed)
                                Text(
                                  softCommunityJoinStatusMessage(
                                    chrome.checkInClosed,
                                  ),
                                  style:
                                      TextStyle(color: tokens.onSurfaceMuted),
                                )
                              else
                                FilledButton(
                                  onPressed: _checkInBusy ? null : _checkIn,
                                  child: Text(
                                    _checkInBusy
                                        ? chrome.checkInPending
                                        : chrome.checkInAction,
                                  ),
                                ),
                            ],
                            if (isArena && started && enrolled) ...[
                              const SizedBox(height: 12),
                              if (arenaFinished)
                                Text(
                                  chrome.arenaFinishedBlurb,
                                  style:
                                      TextStyle(color: tokens.onSurfaceMuted),
                                )
                              else ...[
                                if (arenaActive &&
                                    formatArenaClock(
                                      t?.arenaEndsAt,
                                      daysLabel: chrome.arenaDurationUnitDays,
                                      hoursLabel: chrome.arenaDurationUnitHours,
                                      minutesLabel:
                                          chrome.arenaDurationUnitMinutes,
                                      secondsLabel:
                                          chrome.arenaDurationUnitSeconds,
                                    ).isNotEmpty)
                                  Text(
                                    '${chrome.arenaClockLabel} ${formatArenaClock(
                                      t?.arenaEndsAt,
                                      daysLabel: chrome.arenaDurationUnitDays,
                                      hoursLabel: chrome.arenaDurationUnitHours,
                                      minutesLabel:
                                          chrome.arenaDurationUnitMinutes,
                                      secondsLabel:
                                          chrome.arenaDurationUnitSeconds,
                                    )}',
                                    style: TextStyle(color: tokens.brand),
                                  ),
                                if (arenaActive) const SizedBox(height: 8),
                                if (gameId.isNotEmpty)
                                  FilledButton(
                                    onPressed: () => _openBoard(gameId),
                                    child: Text(chrome.lobbyOpenPlayAction),
                                  )
                                else if (arenaActive && _arenaQueued)
                                  Wrap(
                                    spacing: 8,
                                    crossAxisAlignment:
                                        WrapCrossAlignment.center,
                                    children: [
                                      Text(
                                        chrome.arenaWaitingPair,
                                        style: TextStyle(
                                          color: tokens.onSurfaceMuted,
                                        ),
                                      ),
                                      OutlinedButton(
                                        onPressed: _arenaQueueBusy
                                            ? null
                                            : _leaveArenaQueue,
                                        child: Text(
                                          _arenaQueueBusy
                                              ? chrome.arenaLeaveQueuePending
                                              : chrome.arenaLeaveQueueAction,
                                        ),
                                      ),
                                    ],
                                  )
                                else if (arenaActive)
                                  FilledButton(
                                    onPressed: _arenaQueueBusy
                                        ? null
                                        : _joinArenaQueue,
                                    child: Text(
                                      _arenaQueueBusy
                                          ? chrome.arenaQueuePending
                                          : chrome.arenaQueueAction,
                                    ),
                                  ),
                              ],
                            ],
                            if (!isArena &&
                                started &&
                                next == null &&
                                gameId.isEmpty) ...[
                              const SizedBox(height: 12),
                              Text(
                                chrome.lobbyWaitingStart,
                                style: TextStyle(color: tokens.onSurfaceMuted),
                              ),
                            ],
                            if (!isArena && next != null) ...[
                              const SizedBox(height: 16),
                              Text(
                                chrome.lobbyNextMatchTitle,
                                style: TextStyle(
                                  fontWeight: FontWeight.w600,
                                  color: tokens.brand,
                                ),
                              ),
                              Text(
                                '${(next.playerAUsername).trim().isNotEmpty ? next.playerAUsername.trim() : empty}$sep${(next.playerBUsername).trim().isNotEmpty ? next.playerBUsername.trim() : empty}',
                                style: TextStyle(color: tokens.onSurfaceMuted),
                              ),
                              const SizedBox(height: 8),
                              if (gameId.isEmpty &&
                                  softCommunityJoinStatusMessage(
                                    chrome.readyTimeoutBlurb,
                                  ).isNotEmpty)
                                Padding(
                                  padding: const EdgeInsets.only(bottom: 8),
                                  child: Text(
                                    softCommunityJoinStatusMessage(
                                      chrome.readyTimeoutBlurb,
                                    ),
                                    style: TextStyle(
                                      fontSize: 12,
                                      color: tokens.onSurfaceMuted,
                                    ),
                                  ),
                                ),
                              if (gameId.isNotEmpty)
                                FilledButton(
                                  onPressed: () => _openBoard(gameId),
                                  child: Text(chrome.lobbyOpenPlayAction),
                                )
                              else if (myReady && oppReady)
                                FilledButton(
                                  onPressed: _startGameBusy
                                      ? null
                                      : () => unawaited(_startMatchGame(next)),
                                  child: Text(
                                    _startGameBusy
                                        ? chrome.readyPending
                                        : chrome.lobbyOpenPlayAction,
                                  ),
                                )
                              else if (myReady)
                                Text(
                                  softCommunityJoinStatusMessage(
                                    chrome.readyWaitingOpponent,
                                  ),
                                  style: TextStyle(color: tokens.brand),
                                )
                              else
                                OutlinedButton(
                                  onPressed: _readyBusy
                                      ? null
                                      : () => unawaited(_markReady(next)),
                                  child: Text(
                                    _readyBusy
                                        ? chrome.readyPending
                                        : chrome.readyAction,
                                  ),
                                ),
                            ],
                            if (pageSize > 0) ...[
                              const SizedBox(height: 16),
                              Text(
                                softCommunityRosterTitle(
                                    chrome.lobbyRosterTitle),
                                style: TextStyle(
                                  fontWeight: FontWeight.w600,
                                  color: tokens.brand,
                                ),
                              ),
                              if (_entries.isNotEmpty)
                                ..._entries.map(
                                  (e) => ListTile(
                                    dense: true,
                                    title: Text(
                                      e.username.trim().isNotEmpty
                                          ? e.username.trim()
                                          : empty,
                                    ),
                                    trailing:
                                        (e.checkedInAt ?? '').trim().isNotEmpty
                                            ? Text(
                                                chrome.checkInDone,
                                                style: TextStyle(
                                                  fontSize: 12,
                                                  color: tokens.brand,
                                                ),
                                              )
                                            : null,
                                  ),
                                ),
                              if (_rosterMeta != null)
                                SkipPaginationBar(
                                  meta: _rosterMeta!,
                                  busy: _rosterSoftFetching,
                                  onSkip: (s) =>
                                      unawaited(_loadRosterPage(skip: s)),
                                ),
                            ],
                            if (isArena && _arenaStandings.isNotEmpty) ...[
                              const SizedBox(height: 16),
                              Text(
                                softCompetitionArenaStandingsTitle(
                                  chrome.arenaStandingsTitle,
                                ),
                                style: TextStyle(
                                  fontWeight: FontWeight.w600,
                                  color: tokens.brand,
                                ),
                              ),
                              ..._arenaStandings.map(
                                (r) => ListTile(
                                  dense: true,
                                  leading: Text(
                                    r.placement != null
                                        ? '${r.placement}'
                                        : empty,
                                  ),
                                  title: Text(
                                    r.username.trim().isNotEmpty
                                        ? r.username.trim()
                                        : empty,
                                  ),
                                  trailing: Text(
                                    '${softCompetitionPointsLabel(chrome.arenaPointsLabel)} ${r.arenaPoints}  ${softCompetitionArenaStreakLabel(chrome.arenaStreakLabel)} ${r.arenaStreak}',
                                    style: TextStyle(
                                      fontSize: 12,
                                      color: tokens.onSurfaceMuted,
                                    ),
                                  ),
                                ),
                              ),
                            ],
                            if (_usesStandingsTable) ...[
                              const SizedBox(height: 16),
                              EventStandingsView(
                                standings: _standings,
                                standingsTitle: chrome.lobbyStandingsTitle,
                                playedLabel: chrome.standingsPlayedLabel,
                                winsLabel: chrome.standingsWinsLabel,
                                lossesLabel: chrome.standingsLossesLabel,
                                pointsLabel: chrome.standingsPointsLabel,
                                emptyValue: chrome.emptyValue,
                              ),
                            ] else if (showPlacedFallback && pageSize > 0) ...[
                              const SizedBox(height: 16),
                              Text(
                                chrome.lobbyStandingsTitle,
                                style: TextStyle(
                                  fontWeight: FontWeight.w600,
                                  color: tokens.brand,
                                ),
                              ),
                              ..._placedEntries.map(
                                (e) => ListTile(
                                  dense: true,
                                  leading: Text(e.placement == null
                                      ? empty
                                      : '${e.placement}'),
                                  title: Text(
                                    e.username.trim().isNotEmpty
                                        ? e.username.trim()
                                        : empty,
                                  ),
                                ),
                              ),
                              if (_placedMeta != null)
                                SkipPaginationBar(
                                  meta: _placedMeta!,
                                  busy: _placedSoftFetching,
                                  onSkip: (s) =>
                                      unawaited(_loadPlacedPage(skip: s)),
                                ),
                            ],
                            if (_bracket.isNotEmpty) ...[
                              const SizedBox(height: 8),
                              Text(
                                softCommunityBracketTitle(
                                  chrome.lobbyBracketTitle,
                                ),
                                style: TextStyle(
                                  fontWeight: FontWeight.w600,
                                  color: tokens.brand,
                                ),
                              ),
                              ..._bracket.map((m) {
                                final gid = (m.gameId ?? '').trim();
                                return ListTile(
                                  dense: true,
                                  title: Text(
                                    '${m.roundIndex + 1}/${m.matchIndex + 1} ${(m.statusLabel).trim().isNotEmpty ? m.statusLabel.trim() : empty}',
                                  ),
                                  subtitle: m.isBye
                                      ? null
                                      : Text(
                                          '${m.playerAUsername.trim().isNotEmpty ? m.playerAUsername.trim() : empty}$sep${m.playerBUsername.trim().isNotEmpty ? m.playerBUsername.trim() : empty}',
                                        ),
                                  trailing: gid.isEmpty
                                      ? null
                                      : TextButton(
                                          onPressed: () {
                                            _leaveLobbyThen((nav) {
                                              nav.push(
                                                MaterialPageRoute<void>(
                                                  builder: (_) => SpectatePage(
                                                    accessToken:
                                                        widget.accessToken,
                                                    initialGameId: gid,
                                                  ),
                                                ),
                                              );
                                            });
                                          },
                                          child: Text(
                                            softCommunitySpectateAction(
                                              chrome.lobbySpectateAction,
                                            ),
                                          ),
                                        ),
                                );
                              }),
                              if (started &&
                                  !_bracket.any(
                                    (m) => (m.gameId ?? '').trim().isNotEmpty,
                                  ) &&
                                  chrome.lobbyNoLiveBoards.trim().isNotEmpty)
                                Padding(
                                  padding: const EdgeInsets.only(top: 8),
                                  child: Text(
                                    chrome.lobbyNoLiveBoards.trim(),
                                    style: TextStyle(
                                      color: tokens.onSurfaceMuted,
                                      fontSize: 13,
                                    ),
                                  ),
                                ),
                            ],
                          ],
                        ),
            ),
          ],
        ),
      ),
    );
  }
}
