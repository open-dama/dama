import 'dart:async';
import 'dart:convert';

import 'package:dama_mobile/core/cache/query_cache.dart';
import 'package:dama_mobile/core/network/api_config.dart';
import 'package:dama_mobile/core/types/media_upload_chrome.dart';
import 'package:dama_mobile/core/ui/chrome_date_field.dart';
import 'package:dama_mobile/core/ui/chrome_select_sheet.dart';
import 'package:dama_mobile/core/ui/media_dropzone.dart';
import 'package:dama_mobile/core/util/date_mask.dart';
import 'package:dama_mobile/core/ui/shimmer_skeletons.dart';
import 'package:dama_mobile/core/ui/skip_pagination_bar.dart';
import 'package:dama_mobile/features/leaderboard/leaderboard_cubit.dart'
    show SkipMeta;
import 'package:dama_mobile/features/campaign/cup_campaign_closeout.dart';
import 'package:dama_mobile/features/campaign/cup_campaign_redeem_page.dart';
import 'package:dama_mobile/features/campaign/host_door_card.dart';
import 'package:dama_mobile/features/notifications/notification_inbox_live.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';
import 'package:url_launcher/url_launcher.dart';

class CupCampaignManagePage extends StatefulWidget {
  const CupCampaignManagePage({
    super.key,
    required this.accessToken,
    required this.config,
    required this.entityKind,
    required this.entityId,
    this.page = 'setup',
  });

  final String accessToken;
  final ApiConfig config;
  final String entityKind;
  final String entityId;
  final String page;

  @override
  State<CupCampaignManagePage> createState() => _CupCampaignManagePageState();
}

class _CupCampaignManagePageState extends State<CupCampaignManagePage> {
  Map<String, dynamic>? _chrome;
  Map<String, dynamic>? _campaign;
  Map<String, dynamic>? _insights;
  List<dynamic> _offers = const [];
  List<dynamic> _passes = const [];
  List<dynamic> _flash = const [];
  List<dynamic> _members = const [];
  List<dynamic> _allMembers = const [];
  List<dynamic> _invites = const [];
  List<dynamic> _ledger = const [];
  List<dynamic> _social = const [];
  List<_CupSocialEdit> _socialEdits = [];
  List<_CupSocialEdit> _socialDrafts = [];
  SkipMeta? _passMeta;
  SkipMeta? _memberMeta;
  SkipMeta? _inviteMeta;
  SkipMeta? _ledgerMeta;
  SkipMeta? _socialMeta;
  int _passSkip = 0;
  int _memberSkip = 0;
  int _inviteSkip = 0;
  int _ledgerSkip = 0;
  int _socialSkip = 0;
  String _expiryMode = 'none';
  final _sponsor = TextEditingController();
  final _logo = TextEditingController();
  final _sponsorUser = TextEditingController();
  final _message = TextEditingController();
  final _note = TextEditingController();
  final _pointsName = TextEditingController();
  final _pointsSymbol = TextEditingController();
  final _pointsWin = TextEditingController();
  final _pointsFinish = TextEditingController();
  final _pointsInvite = TextEditingController();
  final _minMoves = TextEditingController();
  final _dailyWin = TextEditingController();
  final _sameOpp = TextEditingController();
  final _dailyPts = TextEditingController();
  final _lifePts = TextEditingController();
  final _claimCap = TextEditingController();
  final _wbDays = TextEditingController();
  final _wbMult = TextEditingController();
  final _offerTitle = TextEditingController();
  final _offerWins = TextEditingController();
  final _offerCost = TextEditingController();
  final _offerPct = TextEditingController();
  final _offerAmt = TextEditingController();
  final _offerMin = TextEditingController();
  final _offerExp = TextEditingController();
  final _offerCap = TextEditingController();
  final _offerNote = TextEditingController();
  final _offerDesc = TextEditingController();
  final _flashTitle = TextEditingController();
  final _flashMult = TextEditingController();
  final _flashStart = TextEditingController();
  final _flashEnd = TextEditingController();
  final _reverseReason = TextEditingController();
  final Set<int> _flashDays = <int>{};
  final _adjustUser = TextEditingController();
  final _adjustUserQuery = TextEditingController();
  String _adjustUserName = '';
  final _adjustDelta = TextEditingController();
  final _adjustReason = TextEditingController();
  final _code = TextEditingController();
  bool _enabled = false;
  bool _platformEnabled = false;
  bool _points = false;
  bool _welcome = false;
  bool _onePerPlayer = true;
  bool _offerActive = true;
  bool _flashActive = true;
  String _offerId = '';
  String _flashId = '';
  String _offerType = '';
  String _tab = 'setup';
  String _entityTitle = '';
  String _expiryUnit = 'days';
  MediaUploadChrome? _dropzoneChrome;
  bool _dropzoneChromeSettled = false;
  bool _logoBusy = false;
  bool _prizeQuoteLoading = false;
  bool _prizeQuoteOn = false;
  double? _prizeQuotePrize;
  double? _prizeQuoteCommission;
  double? _prizeQuotePercent;
  double? _prizeQuotePay;
  double? _prizeQuotePlayers;
  Map<String, dynamic>? _prizeQuoteChrome;
  bool _actionBusy = false;
  bool _loading = true;
  String _error = '';
  String _passQ = '';
  String _passStatusFilter = 'all';
  Timer? _passSearchDebounce;
  final _passSearch = TextEditingController();

  /// Campaign painted from cache, so an unchanged revalidation does not
  /// overwrite form fields the host has started editing.
  String? _paintedCampaign;
  bool _routeCovered = false;
  bool? _tabVisible;
  StreamSubscription<void>? _live;

  String get _cacheKey => CacheKeys.cupCampaign(
        widget.accessToken,
        'manage:${widget.entityKind}:${widget.entityId}',
      );

  @override
  void initState() {
    super.initState();
    final page = widget.page.trim();
    if (page.isNotEmpty) _tab = page;
    _paintCached();
    unawaited(_loadMediaUploadChrome());
    _load(revalidate: _paintedCampaign != null);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) unawaited(_refreshPrizeQuote());
    });
    _live = NotificationInboxLive.changes.listen((_) {
      if (mounted) unawaited(_load(revalidate: true));
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final current = ModalRoute.of(context)?.isCurrent ?? true;
    if (!current) {
      _routeCovered = true;
      return;
    }
    if (_routeCovered) {
      _routeCovered = false;
      unawaited(_load(revalidate: true));
    }
    final visible = TickerMode.of(context);
    if (_tabVisible == false && visible) {
      unawaited(_load(revalidate: true));
    }
    _tabVisible = visible;
  }

  Future<void> _loadMediaUploadChrome() async {
    try {
      final res = await http.get(
        Uri.parse('${widget.config.restUrl}/public/media-upload-chrome'),
      );
      if (!mounted) return;
      if (res.statusCode != 200) {
        setState(() => _dropzoneChromeSettled = true);
        return;
      }
      final body = jsonDecode(res.body);
      if (body is! Map<String, dynamic>) {
        setState(() => _dropzoneChromeSettled = true);
        return;
      }
      final chrome = MediaUploadChrome.fromJson(body);
      setState(() {
        _dropzoneChromeSettled = true;
        if (chrome != null && chrome.isReady) _dropzoneChrome = chrome;
      });
    } catch (_) {
      if (mounted) setState(() => _dropzoneChromeSettled = true);
    }
  }

  void _clearPrizeQuote() {
    _prizeQuoteLoading = false;
    _prizeQuoteOn = false;
    _prizeQuotePrize = null;
    _prizeQuoteCommission = null;
    _prizeQuotePercent = null;
    _prizeQuotePay = null;
    _prizeQuotePlayers = null;
    _prizeQuoteChrome = null;
  }

  Future<void> _refreshPrizeQuote() async {
    final sponsor = _sponsorUser.text.trim();
    if (widget.entityKind != 'tournament' || !_enabled || sponsor.isEmpty) {
      if (!mounted) return;
      setState(_clearPrizeQuote);
      return;
    }
    if (mounted) setState(() => _prizeQuoteLoading = true);
    try {
      final uri =
          Uri.parse('${widget.config.restUrl}/cup-campaigns/prize-quote')
              .replace(queryParameters: {
        'kind': 'tournament',
        'id': widget.entityId,
        'sponsor': sponsor,
        'enabled': 'true',
      });
      final res = await http.get(
        uri,
        headers: {'Authorization': 'Bearer ${widget.accessToken}'},
      );
      if (!mounted) return;
      if (res.statusCode >= 300) {
        setState(() {
          _prizeQuoteOn = false;
          _prizeQuoteChrome = null;
          _prizeQuoteLoading = false;
        });
        return;
      }
      final body = jsonDecode(res.body) as Map<String, dynamic>;
      setState(() {
        _prizeQuoteOn = body['enabled'] == true;
        _prizeQuotePrize = (body['prize'] as num?)?.toDouble();
        _prizeQuoteCommission = (body['commission'] as num?)?.toDouble();
        _prizeQuotePercent = (body['commission_percent'] as num?)?.toDouble();
        _prizeQuotePay = (body['you_pay'] as num?)?.toDouble();
        _prizeQuotePlayers = (body['players_receive'] as num?)?.toDouble();
        _prizeQuoteChrome = body['chrome'] as Map<String, dynamic>?;
        _prizeQuoteLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _prizeQuoteOn = false;
        _prizeQuoteChrome = null;
        _prizeQuoteLoading = false;
      });
    }
  }

  int? _expiryMinutesOrNull() {
    if (_expiryMode != 'length') return null;
    final amount = int.tryParse(_offerExp.text.trim());
    if (amount == null || amount < 1) return null;
    switch (_expiryUnit) {
      case 'hours':
        return amount * 60;
      case 'weeks':
        return amount * 10080;
      case 'months':
        return amount * 30 * 1440;
      case 'days':
      default:
        return amount * 1440;
    }
  }

  void _applyExpiryMinutes(dynamic minutesRaw, dynamic daysRaw) {
    int? minutes;
    if (minutesRaw is num && minutesRaw.toInt() > 0) {
      minutes = minutesRaw.toInt();
    } else if (daysRaw is num && daysRaw.toInt() > 0) {
      minutes = daysRaw.toInt() * 1440;
    }
    if (minutes == null) {
      _offerExp.clear();
      _expiryUnit = 'days';
      _expiryMode = 'none';
      return;
    }
    _expiryMode = 'length';
    if (minutes % (30 * 1440) == 0) {
      _offerExp.text = '${minutes ~/ (30 * 1440)}';
      _expiryUnit = 'months';
      return;
    }
    if (minutes % 10080 == 0) {
      _offerExp.text = '${minutes ~/ 10080}';
      _expiryUnit = 'weeks';
      return;
    }
    if (minutes % 1440 == 0) {
      _offerExp.text = '${minutes ~/ 1440}';
      _expiryUnit = 'days';
      return;
    }
    if (minutes % 60 == 0) {
      _offerExp.text = '${minutes ~/ 60}';
      _expiryUnit = 'hours';
      return;
    }
    _offerExp.text = '${(minutes / 60).round()}';
    _expiryUnit = 'hours';
  }

  Future<bool> _confirmDelete(String bodyKey) async {
    final body = _t(bodyKey);
    final cancel = _t('cancel_action');
    final confirm = _t('delete_action');
    if (body.isEmpty || cancel.isEmpty || confirm.isEmpty) return false;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        content: Text(body),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(cancel),
          ),
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: Text(confirm),
          ),
        ],
      ),
    );
    return ok == true;
  }

  Future<void> _uploadLogo(XFile file) async {
    setState(() => _logoBusy = true);
    try {
      final req = http.MultipartRequest(
        'POST',
        Uri.parse(
          '${widget.config.restUrl}/cup-campaigns/${widget.entityKind}/${widget.entityId}/sponsor-logo',
        ),
      );
      req.headers['Authorization'] = 'Bearer ${widget.accessToken}';
      req.files.add(await http.MultipartFile.fromPath('file', file.path));
      final streamed = await req.send();
      final res = await http.Response.fromStream(streamed);
      if (!await _ok(res)) return;
      final map = jsonDecode(res.body);
      if (map is Map && map['campaign'] is Map) {
        _logo.text =
            ((map['campaign'] as Map)['sponsor_logo_url'] ?? '').toString();
      }
      await _load(revalidate: true);
    } finally {
      if (mounted) setState(() => _logoBusy = false);
    }
  }

  Future<void> _clearLogo() async {
    setState(() => _logoBusy = true);
    try {
      final res = await http.delete(
        Uri.parse(
          '${widget.config.restUrl}/cup-campaigns/${widget.entityKind}/${widget.entityId}/sponsor-logo',
        ),
        headers: _headers,
      );
      if (!await _ok(res)) return;
      _logo.clear();
      await _load(revalidate: true);
    } finally {
      if (mounted) setState(() => _logoBusy = false);
    }
  }

  void _paintCached() {
    final cached = QueryCache.read<Map<String, Object?>>(
      _cacheKey,
      allowStale: true,
    );
    if (cached == null) return;
    _applyManage(
      jsonDecode(cached['body'] as String) as Map<String, dynamic>,
    );
    _paintedCampaign = jsonEncode(_campaign);
    _passes = cached['passes'] as List<dynamic>;
    _members = cached['members'] as List<dynamic>;
    _invites = cached['invites'] as List<dynamic>;
    _ledger = cached['ledger'] as List<dynamic>;
    _social = cached['social'] as List<dynamic>? ?? const [];
    _syncSocialEdits();
    _passMeta = cached['passMeta'] as SkipMeta?;
    _memberMeta = cached['memberMeta'] as SkipMeta?;
    _inviteMeta = cached['inviteMeta'] as SkipMeta?;
    _ledgerMeta = cached['ledgerMeta'] as SkipMeta?;
    _socialMeta = cached['socialMeta'] as SkipMeta?;
    _fillForm();
    _loading = false;
  }

  void _writeCache(String body) {
    // Pass search, filter, and page numbers reset on a new visit.
    if (_passQ.trim().isNotEmpty ||
        _passStatusFilter != 'all' ||
        _passSkip != 0 ||
        _memberSkip != 0 ||
        _inviteSkip != 0 ||
        _ledgerSkip != 0 ||
        _socialSkip != 0) {
      return;
    }
    QueryCache.write(_cacheKey, <String, Object?>{
      'body': body,
      'passes': _passes,
      'members': _members,
      'invites': _invites,
      'ledger': _ledger,
      'social': _social,
      'passMeta': _passMeta,
      'memberMeta': _memberMeta,
      'inviteMeta': _inviteMeta,
      'ledgerMeta': _ledgerMeta,
      'socialMeta': _socialMeta,
    });
  }

  @override
  void dispose() {
    _passSearchDebounce?.cancel();
    _passSearch.dispose();
    for (final c in [
      _sponsor,
      _logo,
      _sponsorUser,
      _message,
      _note,
      _pointsName,
      _pointsSymbol,
      _pointsWin,
      _pointsFinish,
      _pointsInvite,
      _minMoves,
      _dailyWin,
      _sameOpp,
      _dailyPts,
      _lifePts,
      _claimCap,
      _wbDays,
      _wbMult,
      _offerTitle,
      _offerWins,
      _offerCost,
      _offerPct,
      _offerAmt,
      _offerMin,
      _offerExp,
      _offerCap,
      _offerNote,
      _offerDesc,
      _flashTitle,
      _flashMult,
      _flashStart,
      _flashEnd,
      _adjustUser,
      _adjustUserQuery,
      _adjustDelta,
      _adjustReason,
      _code,
      _reverseReason,
    ]) {
      c.dispose();
    }
    for (final row in [..._socialEdits, ..._socialDrafts]) {
      row.dispose();
    }
    unawaited(_live?.cancel());
    super.dispose();
  }

  String _t(String key) => ((_chrome?[key] ?? '') as String).trim();

  String _busyLabel(String idleKey, String pendingKey) {
    final pending = _t(pendingKey);
    if (_actionBusy && pending.isNotEmpty) return pending;
    return _t(idleKey);
  }

  String _join(List<String> parts) {
    final clean = parts.where((s) => s.trim().isNotEmpty).toList();
    final sep = _t('meta_separator');
    if (sep.isEmpty) return '';
    return clean.join(sep);
  }

  String _passStatus(String status) {
    if (status == 'used') return _t('pass_used');
    if (status == 'expired') return _t('pass_expired');
    if (status == 'active') return _t('pass_active');
    return '';
  }

  bool get _ready =>
      _t('setup_title').isNotEmpty &&
      _t('save_action').isNotEmpty &&
      _t('redeem_title').isNotEmpty &&
      _t('redeem_lookup').isNotEmpty &&
      _t('redeem_confirm').isNotEmpty &&
      _t('redeem_verify').isNotEmpty &&
      _t('redeem_scan').isNotEmpty &&
      _t('redeem_closeout_title').isNotEmpty &&
      _t('sponsor_name_label').isNotEmpty &&
      _t('offer_title_label').isNotEmpty &&
      _t('kpi_joined').isNotEmpty &&
      _t('kpi_leads').isNotEmpty &&
      _t('kpi_customers').isNotEmpty &&
      _t('tab_setup').isNotEmpty &&
      _t('tab_offers').isNotEmpty &&
      _t('tab_passes').isNotEmpty &&
      _t('tab_report').isNotEmpty &&
      _t('meta_separator').isNotEmpty;

  Map<String, String> get _headers => {
        'Authorization': 'Bearer ${widget.accessToken}',
        'Content-Type': 'application/json',
      };

  int? _intOrNull(TextEditingController c) {
    final raw = c.text.trim();
    if (raw.isEmpty) return null;
    return int.tryParse(raw);
  }

  double? _numOrNull(TextEditingController c) {
    final raw = c.text.trim();
    if (raw.isEmpty) return null;
    return double.tryParse(raw);
  }

  void _setNum(TextEditingController c, dynamic value) {
    c.text = value == null ? '' : '$value';
  }

  void _applyManage(Map<String, dynamic> map) {
    _chrome = map['chrome'] as Map<String, dynamic>?;
    _campaign = map['campaign'] as Map<String, dynamic>?;
    _insights = map['insights'] as Map<String, dynamic>?;
    _offers = map['offers'] as List<dynamic>? ?? const [];
    _flash = map['flash'] as List<dynamic>? ?? const [];
    _allMembers = map['members'] as List<dynamic>? ?? const [];
    _platformEnabled = map['platform_enabled'] == true;
    _entityTitle = (map['entity_title'] ?? '').toString().trim();
    if (map['social'] is List) {
      _social = map['social'] as List<dynamic>;
      _syncSocialEdits();
    }
    _error = '';
  }

  void _fillForm() {
    final camp = _campaign;
    _enabled = camp?['enabled'] == true;
    _points = camp?['points_enabled'] == true;
    _welcome = camp?['welcome_back_enabled'] == true;
    _sponsor.text = (camp?['sponsor_name'] ?? '').toString();
    _logo.text = (camp?['sponsor_logo_url'] ?? '').toString();
    _sponsorUser.text = (camp?['sponsor_user_id'] ?? '').toString();
    _message.text = (camp?['sponsor_message'] ?? '').toString();
    if (_message.text.trim().isEmpty) {
      final template = _t('sponsor_message_template');
      if (template.isNotEmpty) _message.text = template;
    }
    _note.text = (camp?['post_game_note'] ?? '').toString();
    if (_note.text.trim().isEmpty) {
      final template = _t('post_game_note_template');
      if (template.isNotEmpty) _note.text = template;
    }
    _pointsName.text = (camp?['points_name'] ?? '').toString();
    _pointsSymbol.text = (camp?['points_symbol'] ?? '').toString();
    _pointsWin.text = '${camp?['points_per_win'] ?? ''}';
    _pointsFinish.text = '${camp?['points_for_finish'] ?? ''}';
    _pointsInvite.text = '${camp?['points_for_invite'] ?? ''}';
    _setNum(_minMoves, camp?['min_moves']);
    _setNum(_dailyWin, camp?['daily_win_cap']);
    _setNum(_sameOpp, camp?['same_opponent_cap']);
    _setNum(_dailyPts, camp?['daily_points_cap']);
    _setNum(_lifePts, camp?['lifetime_points_cap']);
    _setNum(_claimCap, camp?['claim_cap_per_player']);
    _setNum(_wbDays, camp?['welcome_back_idle_days']);
    _setNum(_wbMult, camp?['welcome_back_multiplier']);
  }

  Future<void> _load({bool revalidate = false}) async {
    try {
      final res = await http.get(
        Uri.parse(
          '${widget.config.restUrl}/cup-campaigns/${widget.entityKind}/${widget.entityId}/manage',
        ),
        headers: {'Authorization': 'Bearer ${widget.accessToken}'},
      );
      if (!mounted) return;
      if (res.statusCode >= 300) {
        if (revalidate) return;
        Map<String, dynamic>? chrome;
        try {
          final chromeRes = await http.get(
            Uri.parse('${widget.config.restUrl}/public/cup-campaign-chrome'),
          );
          if (chromeRes.statusCode < 300) {
            final map = jsonDecode(chromeRes.body);
            if (map is Map) chrome = Map<String, dynamic>.from(map);
          }
        } catch (_) {}
        if (!mounted) return;
        setState(() {
          if (chrome != null) _chrome = chrome;
          _loading = false;
          _error = _t('load_failed');
        });
        return;
      }
      final map = jsonDecode(res.body) as Map<String, dynamic>;
      final keepForm =
          revalidate && jsonEncode(map['campaign']) == _paintedCampaign;
      setState(() {
        _applyManage(map);
        if (!revalidate) {
          _passes = const [];
          _members = const [];
          _invites = const [];
          _ledger = const [];
        }
      });
      final pageSize = int.tryParse(_t('list_page_size')) ?? 0;
      if (pageSize > 0) {
        await _loadPaged(pageSize);
      }
      if (!mounted) return;
      setState(() {
        _loading = false;
        if (!keepForm) _fillForm();
      });
      unawaited(_refreshPrizeQuote());
      _writeCache(res.body);
    } catch (_) {
      if (!mounted || revalidate) return;
      setState(() {
        _loading = false;
        _error = _t('load_failed');
      });
    }
  }

  Future<void> _loadPaged(int pageSize) async {
    try {
      final headers = {'Authorization': 'Bearer ${widget.accessToken}'};
      final passUri = Uri.parse(
        '${widget.config.restUrl}/cup-campaigns/${widget.entityKind}/${widget.entityId}/passes',
      ).replace(queryParameters: {
        'skip': '$_passSkip',
        'limit': '$pageSize',
        if (_passQ.trim().isNotEmpty) 'q': _passQ.trim(),
        if (_passStatusFilter == 'active' ||
            _passStatusFilter == 'used' ||
            _passStatusFilter == 'expired')
          'status': _passStatusFilter,
      });
      final passRes = await http.get(passUri, headers: headers);
      final memberRes = await http.get(
        Uri.parse(
          '${widget.config.restUrl}/cup-campaigns/${widget.entityKind}/${widget.entityId}/members?skip=$_memberSkip&limit=$pageSize',
        ),
        headers: headers,
      );
      final inviteRes = await http.get(
        Uri.parse(
          '${widget.config.restUrl}/cup-campaigns/${widget.entityKind}/${widget.entityId}/invites?skip=$_inviteSkip&limit=$pageSize',
        ),
        headers: headers,
      );
      final ledgerRes = await http.get(
        Uri.parse(
          '${widget.config.restUrl}/cup-campaigns/${widget.entityKind}/${widget.entityId}/ledger?skip=$_ledgerSkip&limit=$pageSize',
        ),
        headers: headers,
      );
      final socialRes = await http.get(
        Uri.parse(
          '${widget.config.restUrl}/cup-campaigns/${widget.entityKind}/${widget.entityId}/social?skip=$_socialSkip&limit=$pageSize',
        ),
        headers: headers,
      );
      List<dynamic>? manageSocial;
      try {
        final manageRes = await http.get(
          Uri.parse(
            '${widget.config.restUrl}/cup-campaigns/${widget.entityKind}/${widget.entityId}/manage',
          ),
          headers: headers,
        );
        if (manageRes.statusCode < 300) {
          final manageMap = jsonDecode(manageRes.body) as Map<String, dynamic>;
          if (manageMap['social'] is List) {
            manageSocial = List<dynamic>.from(manageMap['social'] as List);
          }
        }
      } catch (_) {}
      if (!mounted) return;
      setState(() {
        if (passRes.statusCode < 300) {
          final map = jsonDecode(passRes.body) as Map<String, dynamic>;
          _passes = map['passes'] as List<dynamic>? ?? _passes;
          final meta = map['meta'];
          _passMeta = meta is Map
              ? SkipMeta.fromJson(Map<String, dynamic>.from(meta))
              : _passMeta;
        }
        if (memberRes.statusCode < 300) {
          final map = jsonDecode(memberRes.body) as Map<String, dynamic>;
          _members = map['members'] as List<dynamic>? ?? _members;
          final meta = map['meta'];
          _memberMeta = meta is Map
              ? SkipMeta.fromJson(Map<String, dynamic>.from(meta))
              : _memberMeta;
        }
        if (inviteRes.statusCode < 300) {
          final map = jsonDecode(inviteRes.body) as Map<String, dynamic>;
          _invites = map['invites'] as List<dynamic>? ?? _invites;
          final meta = map['meta'];
          _inviteMeta = meta is Map
              ? SkipMeta.fromJson(Map<String, dynamic>.from(meta))
              : _inviteMeta;
        }
        if (ledgerRes.statusCode < 300) {
          final map = jsonDecode(ledgerRes.body) as Map<String, dynamic>;
          _ledger = map['ledger'] as List<dynamic>? ?? _ledger;
          final meta = map['meta'];
          _ledgerMeta = meta is Map
              ? SkipMeta.fromJson(Map<String, dynamic>.from(meta))
              : _ledgerMeta;
        }
        final pagedSocial = socialRes.statusCode < 300
            ? ((jsonDecode(socialRes.body) as Map<String, dynamic>)['social']
                    as List<dynamic>? ??
                const [])
            : const <dynamic>[];
        final usePaged = socialRes.statusCode < 300 &&
            (pagedSocial.isNotEmpty ||
                manageSocial == null ||
                manageSocial.isEmpty);
        if (usePaged) {
          final map = jsonDecode(socialRes.body) as Map<String, dynamic>;
          _social = map['social'] as List<dynamic>? ?? _social;
          final meta = map['meta'];
          _socialMeta = meta is Map
              ? SkipMeta.fromJson(Map<String, dynamic>.from(meta))
              : _socialMeta;
          _syncSocialEdits();
        } else {
          final all = manageSocial ?? List<dynamic>.from(_social);
          if (pageSize > 0) {
            final start = _socialSkip < 0 ? 0 : _socialSkip;
            final end = start + pageSize;
            _social = start >= all.length
                ? const []
                : all.sublist(start, end > all.length ? all.length : end);
            final labels = _passMeta;
            if (labels != null && labels.nextActionLabel.trim().isNotEmpty) {
              final total = all.length;
              final totalPages =
                  total < 1 ? 1 : ((total + pageSize - 1) ~/ pageSize);
              final page = (start ~/ pageSize) + 1;
              _socialMeta = SkipMeta(
                skip: start,
                limit: pageSize,
                page: page < 1 ? 1 : page,
                totalPages: totalPages,
                total: total,
                hasMore: start + pageSize < total,
                prevSkip: start >= pageSize ? start - pageSize : null,
                nextSkip: start + pageSize < total ? start + pageSize : null,
                firstSkip: 0,
                lastSkip: totalPages > 0 ? (totalPages - 1) * pageSize : 0,
                prevActionLabel: labels.prevActionLabel,
                nextActionLabel: labels.nextActionLabel,
                firstActionLabel: labels.firstActionLabel,
                lastActionLabel: labels.lastActionLabel,
                skipToActionLabel: labels.skipToActionLabel,
                pageSummary: labels.pageSummary,
              );
            }
          } else {
            _social = all;
          }
          _syncSocialEdits();
        }
      });
    } catch (_) {}
  }

  Future<bool> _ok(http.Response res) async {
    // Only mutations pass through here, so success makes cached reads stale.
    if (res.statusCode < 300) {
      QueryCache.invalidatePrefix(CacheKeys.cupCampaigns);
      return true;
    }
    if (!mounted) return false;
    var key = '';
    try {
      final map = jsonDecode(res.body);
      final fromBody =
          map is Map ? (map['error_key'] ?? '').toString().trim() : '';
      if (fromBody.isNotEmpty) key = fromBody;
    } catch (_) {}
    final msg = _t(key);
    if (msg.isNotEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
    }
    return false;
  }

  Future<void> _save() async {
    if (_actionBusy) return;
    setState(() => _actionBusy = true);
    try {
      final body = {
        ...?_campaign,
        'enabled': _enabled,
        'sponsor_name': _sponsor.text.trim(),
        'sponsor_logo_url': _logo.text.trim(),
        if (widget.entityKind == 'tournament')
          'sponsor_user_id': _sponsorUser.text.trim(),
        'sponsor_message': _message.text.trim(),
        'post_game_note': _note.text.trim(),
        'points_enabled': _points,
        'points_name': _pointsName.text.trim(),
        'points_symbol': _pointsSymbol.text.trim(),
        'points_per_win': int.tryParse(_pointsWin.text.trim()),
        'points_for_finish': int.tryParse(_pointsFinish.text.trim()),
        'points_for_invite': int.tryParse(_pointsInvite.text.trim()),
        'min_moves': _intOrNull(_minMoves),
        'daily_win_cap': _intOrNull(_dailyWin),
        'same_opponent_cap': _intOrNull(_sameOpp),
        'daily_points_cap': _intOrNull(_dailyPts),
        'lifetime_points_cap': _intOrNull(_lifePts),
        'claim_cap_per_player': _intOrNull(_claimCap),
        'welcome_back_enabled': _welcome,
        'welcome_back_idle_days': _intOrNull(_wbDays),
        'welcome_back_multiplier': _numOrNull(_wbMult),
      };
      final res = await http.put(
        Uri.parse(
          '${widget.config.restUrl}/cup-campaigns/${widget.entityKind}/${widget.entityId}/manage',
        ),
        headers: _headers,
        body: jsonEncode(body),
      );
      if (!await _ok(res)) return;
      await _load(revalidate: true);
    } finally {
      if (mounted) setState(() => _actionBusy = false);
    }
  }

  void _disposeSocialRows(List<_CupSocialEdit> rows) {
    if (rows.isEmpty) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      for (final row in rows) {
        row.dispose();
      }
    });
  }

  void _syncSocialEdits() {
    final previous = _socialEdits;
    _socialEdits = _social
        .whereType<Map>()
        .map((raw) => _CupSocialEdit.fromMap(Map<String, dynamic>.from(raw)))
        .toList();
    _disposeSocialRows(previous);
  }

  void _clearSocialDrafts() {
    final previous = _socialDrafts;
    _socialDrafts = [];
    _disposeSocialRows(previous);
  }

  Future<void> _saveSocial(_CupSocialEdit row) async {
    if (_actionBusy) return;
    setState(() => _actionBusy = true);
    try {
      final name = row.name.text.trim();
      final url = row.url.text.trim();
      final detected = _detectSocialIcon(
          name.isEmpty ? row.platform.text.trim() : name, url);
      final platform = row.platform.text.trim().isNotEmpty
          ? row.platform.text.trim()
          : (detected.isNotEmpty
              ? detected
              : name.toLowerCase().replaceAll(' ', '_'));
      final res = await http.put(
        Uri.parse(
          '${widget.config.restUrl}/cup-campaigns/${widget.entityKind}/${widget.entityId}/social',
        ),
        headers: _headers,
        body: jsonEncode({
          if (row.id.trim().isNotEmpty) 'id': row.id.trim(),
          'platform_key': platform,
          'name': name,
          'url': url,
          'icon': detected,
          'points': _intOrNull(row.points) ?? 0,
          'active': row.active,
        }),
      );
      if (!await _ok(res)) return;
      _clearSocialDrafts();
      await _load(revalidate: true);
    } finally {
      if (mounted) setState(() => _actionBusy = false);
    }
  }

  IconData _socialGlyph(String icon) {
    switch (icon) {
      case 'instagram':
        return Icons.camera_alt_outlined;
      case 'facebook':
        return Icons.facebook;
      case 'twitter':
        return Icons.alternate_email;
      case 'tiktok':
        return Icons.music_note;
      case 'youtube':
        return Icons.play_circle_outline;
      case 'linkedin':
        return Icons.work_outline;
      case 'telegram':
        return Icons.send;
      case 'whatsapp':
        return Icons.chat_outlined;
      default:
        return Icons.public;
    }
  }

  String _detectSocialIcon(String name, String url) {
    final search = '${name.toLowerCase()} ${url.toLowerCase()}';
    if (search.contains('instagram')) return 'instagram';
    if (search.contains('facebook') || search.contains('fb.com')) {
      return 'facebook';
    }
    if (search.contains('twitter') ||
        search.contains('x.com') ||
        search.contains('t.co')) {
      return 'twitter';
    }
    if (search.contains('tiktok')) return 'tiktok';
    if (search.contains('youtube') || search.contains('youtu.be')) {
      return 'youtube';
    }
    if (search.contains('linkedin')) return 'linkedin';
    if (search.contains('telegram') || search.contains('t.me')) {
      return 'telegram';
    }
    if (search.contains('whatsapp') || search.contains('wa.me')) {
      return 'whatsapp';
    }
    if (search.contains('snapchat')) return 'snapchat';
    return '';
  }

  Future<void> _deleteSocial(String id) async {
    if (id.trim().isEmpty || _actionBusy) return;
    if (_t('social_remove_confirm').isNotEmpty &&
        _t('cancel_action').isNotEmpty &&
        _t('social_remove').isNotEmpty) {
      final ok = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          content: Text(_t('social_remove_confirm')),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: Text(_t('cancel_action')),
            ),
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(true),
              child: Text(_t('social_remove')),
            ),
          ],
        ),
      );
      if (ok != true || !mounted) return;
    }
    setState(() => _actionBusy = true);
    try {
      final res = await http.delete(
        Uri.parse(
          '${widget.config.restUrl}/cup-campaigns/${widget.entityKind}/${widget.entityId}/social/${Uri.encodeComponent(id)}',
        ),
        headers: _headers,
      );
      if (!await _ok(res)) return;
      await _load(revalidate: true);
    } finally {
      if (mounted) setState(() => _actionBusy = false);
    }
  }

  Future<void> _saveOffer() async {
    if (_offerType.trim().isEmpty || _actionBusy) return;
    setState(() => _actionBusy = true);
    try {
      final res = await http.post(
        Uri.parse(
          '${widget.config.restUrl}/cup-campaigns/${widget.entityKind}/${widget.entityId}/offers',
        ),
        headers: _headers,
        body: jsonEncode({
          if (_offerId.trim().isNotEmpty) 'id': _offerId.trim(),
          'title': _offerTitle.text.trim(),
          'offer_type': _offerType,
          'milestone_wins': _intOrNull(_offerWins),
          'points_cost': _intOrNull(_offerCost),
          'percent_off': _numOrNull(_offerPct),
          'amount_off': _numOrNull(_offerAmt),
          'min_spend': _numOrNull(_offerMin),
          'expiry_minutes': _expiryMinutesOrNull(),
          'total_cap': _intOrNull(_offerCap),
          'description': _offerDesc.text.trim(),
          'claim_note': _offerNote.text.trim(),
          'one_per_player': _onePerPlayer,
          'active': _offerActive,
        }),
      );
      if (!await _ok(res)) return;
      _offerId = '';
      _offerTitle.clear();
      _offerWins.clear();
      _offerCost.clear();
      _offerPct.clear();
      _offerAmt.clear();
      _offerMin.clear();
      _offerExp.clear();
      _expiryUnit = 'days';
      _offerCap.clear();
      _offerNote.clear();
      _offerDesc.clear();
      _offerType = '';
      _onePerPlayer = true;
      _offerActive = true;
      await _load(revalidate: true);
    } finally {
      if (mounted) setState(() => _actionBusy = false);
    }
  }

  void _editOffer(Map<String, dynamic> offer) {
    setState(() {
      _offerId = (offer['id'] ?? '').toString();
      _offerTitle.text = (offer['title'] ?? '').toString();
      _offerType = (offer['offer_type'] ?? '').toString();
      _setNum(_offerWins, offer['milestone_wins']);
      _setNum(_offerCost, offer['points_cost']);
      _setNum(_offerPct, offer['percent_off']);
      _setNum(_offerAmt, offer['amount_off']);
      _setNum(_offerMin, offer['min_spend']);
      _applyExpiryMinutes(offer['expiry_minutes'], offer['expiry_days']);
      _setNum(_offerCap, offer['total_cap']);
      _offerDesc.text = (offer['description'] ?? '').toString();
      _offerNote.text = (offer['claim_note'] ?? '').toString();
      _onePerPlayer = offer['one_per_player'] == true;
      _offerActive = offer['active'] == true;
    });
  }

  void _editFlash(Map<String, dynamic> flash) {
    setState(() {
      _flashId = (flash['id'] ?? '').toString();
      _flashTitle.text = (flash['title'] ?? '').toString();
      _flashMult.text =
          flash['multiplier'] == null ? '' : '${flash['multiplier']}';
      _flashStart.text = _localDateTime(flash['starts_at']);
      _flashEnd.text = _localDateTime(flash['ends_at']);
      _flashDays
        ..clear()
        ..addAll(
          ((flash['weekdays'] as List<dynamic>?) ?? const [])
              .whereType<num>()
              .map((d) => d.toInt()),
        );
      _flashActive = flash['active'] == true;
    });
  }

  static final _integerFormatters = <TextInputFormatter>[
    FilteringTextInputFormatter.digitsOnly,
    LengthLimitingTextInputFormatter(9),
  ];

  static final _integerKeyboard = TextInputType.number;

  static final _decimalFormatters = <TextInputFormatter>[
    TextInputFormatter.withFunction((oldValue, newValue) {
      final next = newValue.copyWith(text: newValue.text.replaceAll(',', '.'));
      return RegExp(r'^\d*\.?\d{0,4}$').hasMatch(next.text) ? next : oldValue;
    }),
  ];

  static final _signedFormatters = <TextInputFormatter>[
    TextInputFormatter.withFunction(
      (oldValue, newValue) =>
          RegExp(r'^-?\d{0,9}$').hasMatch(newValue.text) ? newValue : oldValue,
    ),
  ];

  String _fieldBlurb(String labelKey) {
    if (labelKey.endsWith('_label')) {
      return _t('${labelKey.substring(0, labelKey.length - 6)}_blurb');
    }
    return _t('${labelKey}_blurb');
  }

  InputDecoration _decoration(
    String labelKey,
    String hintKey, {
    bool multiline = false,
    bool withHelper = true,
  }) {
    final hint = _t(hintKey);
    final helper = withHelper ? _fieldBlurb(labelKey) : '';
    return InputDecoration(
      labelText: _t(labelKey),
      hintText: hint.isEmpty ? null : hint,
      helperText: helper.isEmpty ? null : helper,
      helperMaxLines: 4,
      floatingLabelBehavior: FloatingLabelBehavior.always,
      alignLabelWithHint: multiline,
      border: const OutlineInputBorder(),
    );
  }

  Widget _spaced(Widget child) =>
      Padding(padding: const EdgeInsets.only(top: 12), child: child);

  Widget _field(
    TextEditingController c,
    String labelKey,
    String hintKey, {
    TextInputType? keyboard,
    List<TextInputFormatter>? formatters,
    Widget? prefixIcon,
    ValueChanged<String>? onChanged,
  }) {
    return _spaced(
      TextField(
        controller: c,
        keyboardType: keyboard,
        inputFormatters: formatters,
        autocorrect: false,
        enableSuggestions: false,
        onChanged: onChanged,
        decoration: _decoration(labelKey, hintKey).copyWith(
          prefixIcon: prefixIcon,
        ),
      ),
    );
  }

  Widget _area(TextEditingController c, String labelKey, String hintKey) {
    return _spaced(
      TextField(
        controller: c,
        keyboardType: TextInputType.multiline,
        textCapitalization: TextCapitalization.sentences,
        minLines: 3,
        maxLines: 5,
        decoration: _decoration(labelKey, hintKey, multiline: true),
      ),
    );
  }

  void _stepNumber(
    TextEditingController c,
    num delta, {
    bool decimal = false,
    bool allowNegative = false,
  }) {
    final raw = c.text.trim();
    final current = decimal ? double.tryParse(raw) : int.tryParse(raw);
    final base = current ?? 0;
    final next = base + delta;
    if (!allowNegative && next < 0) {
      c.clear();
    } else if (decimal) {
      final text = next.toStringAsFixed(4).replaceFirst(RegExp(r'\.?0+$'), '');
      c.text = text;
    } else {
      c.text = '${next.toInt()}';
    }
    setState(() {});
  }

  Widget _numberStepper(
    TextEditingController c, {
    required bool decimal,
    bool allowNegative = false,
  }) {
    return SizedBox(
      width: 40,
      height: 48,
      child: DecoratedBox(
        decoration: BoxDecoration(
          border: Border(
            left: BorderSide(color: Theme.of(context).dividerColor),
          ),
        ),
        child: Column(
          children: [
            Expanded(
              child: InkWell(
                onTap: () => _stepNumber(
                  c,
                  decimal ? 0.1 : 1,
                  decimal: decimal,
                  allowNegative: allowNegative,
                ),
                child: Tooltip(
                  message: _t('number_increase'),
                  child: const Center(
                    child: Icon(Icons.keyboard_arrow_up, size: 22),
                  ),
                ),
              ),
            ),
            Expanded(
              child: InkWell(
                onTap: () => _stepNumber(
                  c,
                  decimal ? -0.1 : -1,
                  decimal: decimal,
                  allowNegative: allowNegative,
                ),
                child: Tooltip(
                  message: _t('number_decrease'),
                  child: const Center(
                    child: Icon(Icons.keyboard_arrow_down, size: 22),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _socialEditor(_CupSocialEdit row) {
    final glyph = _detectSocialIcon(
      row.name.text.trim().isEmpty
          ? row.platform.text.trim()
          : row.name.text.trim(),
      row.url.text.trim(),
    );
    return Card(
      margin: const EdgeInsets.only(top: 12),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 8, 12, 12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Icon(_socialGlyph(glyph)),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    row.name.text.trim().isEmpty
                        ? _t('social_name_label')
                        : row.name.text.trim(),
                    style: const TextStyle(fontWeight: FontWeight.w600),
                  ),
                ),
                if (row.draft && _t('cancel_action').isNotEmpty)
                  IconButton(
                    tooltip: _t('cancel_action'),
                    onPressed: _actionBusy
                        ? null
                        : () => setState(() {
                              _socialDrafts = _socialDrafts
                                  .where((item) => item != row)
                                  .toList();
                              _disposeSocialRows([row]);
                            }),
                    icon: const Icon(Icons.delete_outline),
                  )
                else if (!row.draft && _t('social_remove').isNotEmpty)
                  IconButton(
                    tooltip: _t('social_remove'),
                    onPressed: _actionBusy ? null : () => _deleteSocial(row.id),
                    icon: const Icon(Icons.delete_outline),
                  ),
              ],
            ),
            _field(
              row.name,
              'social_name_label',
              'social_name_placeholder',
              onChanged: (_) => setState(() {}),
            ),
            if (_t('social_icon_label').isNotEmpty)
              _spaced(InputDecorator(
                decoration: InputDecoration(
                  labelText: _t('social_icon_label'),
                  hintText: _t('social_icon_placeholder').isEmpty
                      ? null
                      : _t('social_icon_placeholder'),
                  helperText: _t('social_icon_blurb').isEmpty
                      ? null
                      : _t('social_icon_blurb'),
                  helperMaxLines: 4,
                  prefixIcon: Icon(_socialGlyph(glyph)),
                  border: const OutlineInputBorder(),
                ),
                child: Text(glyph),
              )),
            _field(
              row.url,
              'social_url_label',
              'social_url_placeholder',
              prefixIcon: const Icon(Icons.open_in_new),
              onChanged: (_) => setState(() {}),
            ),
            _field(
              row.platform,
              'social_platform_label',
              'social_platform_placeholder',
              onChanged: (_) => setState(() {}),
            ),
            _integer(
                row.points, 'social_points_label', 'social_points_placeholder'),
            if (_t('social_active_label').isNotEmpty)
              SwitchListTile(
                title: Text(_t('social_active_label')),
                subtitle: _t('social_active_blurb').isEmpty
                    ? null
                    : Text(_t('social_active_blurb')),
                value: row.active,
                onChanged:
                    _actionBusy ? null : (v) => setState(() => row.active = v),
              ),
            if (_t('social_save').isNotEmpty)
              _spaced(FilledButton(
                  onPressed: _actionBusy ? null : () => _saveSocial(row),
                  child:
                      Text(_busyLabel('social_save', 'social_save_pending')))),
            if (_t('cancel_action').isNotEmpty)
              TextButton(
                onPressed: _actionBusy
                    ? null
                    : () => setState(() {
                          if (row.draft) {
                            _socialDrafts = _socialDrafts
                                .where((item) => item != row)
                                .toList();
                            _disposeSocialRows([row]);
                            return;
                          }
                          row.restore();
                        }),
                child: Text(_t('cancel_action')),
              ),
          ],
        ),
      ),
    );
  }

  Widget _integer(
    TextEditingController c,
    String labelKey,
    String hintKey, {
    bool withHelper = true,
  }) {
    return _spaced(
      TextField(
        controller: c,
        keyboardType: _integerKeyboard,
        inputFormatters: _integerFormatters,
        autocorrect: false,
        enableSuggestions: false,
        decoration:
            _decoration(labelKey, hintKey, withHelper: withHelper).copyWith(
          suffixIcon: _numberStepper(c, decimal: false),
          suffixIconConstraints:
              const BoxConstraints(minWidth: 40, minHeight: 48),
        ),
      ),
    );
  }

  Widget _decimal(TextEditingController c, String labelKey, String hintKey) {
    return _spaced(
      TextField(
        controller: c,
        keyboardType: const TextInputType.numberWithOptions(decimal: true),
        inputFormatters: _decimalFormatters,
        autocorrect: false,
        enableSuggestions: false,
        decoration: _decoration(labelKey, hintKey).copyWith(
          suffixIcon: _numberStepper(c, decimal: true),
          suffixIconConstraints:
              const BoxConstraints(minWidth: 40, minHeight: 48),
        ),
      ),
    );
  }

  Widget _select({
    required String labelKey,
    required String hintKey,
    required String value,
    required Map<String, String> options,
    required ValueChanged<String> onPicked,
  }) {
    final helper = _fieldBlurb(labelKey);
    return _spaced(
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ChromeSelectField(
            label: _t(labelKey),
            valueLabel: options[value] ?? '',
            hintText: _t(hintKey),
            floatLabel: true,
            onTap: () async {
              final picked = await showChromeOptionSheet<String>(
                context: context,
                title: _t(labelKey),
                selected: value.isEmpty ? null : value,
                options: [
                  for (final option in options.entries)
                    ChromeSelectOption(value: option.key, label: option.value),
                ],
              );
              if (picked == null || !mounted) return;
              onPicked(picked);
            },
          ),
          if (helper.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Text(
                helper,
                style: Theme.of(context).textTheme.bodySmall,
              ),
            ),
        ],
      ),
    );
  }

  Widget _dateTime(TextEditingController c, String labelKey, String hintKey) {
    final clearLabel = _t('flash_clear_action');
    return _spaced(
      Row(
        children: [
          Expanded(
            child: ChromeDateTimeField(
              label: _t(labelKey),
              valueText: c.text,
              hintText: _t(hintKey),
              helperText:
                  _fieldBlurb(labelKey).isEmpty ? null : _fieldBlurb(labelKey),
              helperMaxLines: 4,
              floatLabel: true,
              firstDate: DateTime(DateTime.now().year - 1),
              onPicked: (picked) =>
                  setState(() => c.text = formatUsDateTime(picked)),
            ),
          ),
          if (c.text.isNotEmpty)
            IconButton(
              tooltip: clearLabel.isEmpty ? null : clearLabel,
              onPressed: () => setState(c.clear),
              icon: const Icon(Icons.close),
            ),
        ],
      ),
    );
  }

  String _localDateTime(dynamic iso) {
    final parsed = DateTime.tryParse((iso ?? '').toString());
    return parsed == null ? '' : formatUsDateTime(parsed.toLocal());
  }

  @override
  Widget build(BuildContext context) {
    if (_loading || (!_ready && _error.isEmpty)) {
      return Scaffold(
        appBar: AppBar(),
        body: CampaignWorkspaceSkeleton(page: widget.page),
      );
    }
    if (_error.isNotEmpty) {
      return Scaffold(
        appBar: AppBar(),
        body: Center(child: Text(_error, textAlign: TextAlign.center)),
      );
    }
    if (!_ready) {
      final msg = _t('chrome_unavailable');
      return Scaffold(
        appBar: AppBar(),
        body: msg.isEmpty
            ? CampaignWorkspaceSkeleton(page: widget.page)
            : Center(child: Text(msg, textAlign: TextAlign.center)),
      );
    }
    if (!_platformEnabled) {
      final msg = _t('campaign_off');
      return Scaffold(
        appBar: AppBar(title: Text(_t('host_nav'))),
        body: Center(child: Text(msg, textAlign: TextAlign.center)),
      );
    }
    final page = widget.page.trim();
    final showOverview = page == 'overview' || page.isEmpty;
    final showSetup = _tab == 'setup';
    final showSocial = _tab == 'social';
    final showOffers = _tab == 'offers';
    final showPasses = _tab == 'passes';
    final showReport = _tab == 'report';
    final showKpis = showOverview;
    final showChips = page.isEmpty;
    return Scaffold(
      appBar: AppBar(
        title: Text(_entityTitle),
        actions: [
          if (_t('redeem_nav').isNotEmpty)
            IconButton(
              tooltip: _t('redeem_nav'),
              onPressed: () async {
                await Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => CupCampaignRedeemPage(
                      accessToken: widget.accessToken,
                      config: widget.config,
                    ),
                  ),
                );
                if (mounted) await _load(revalidate: true);
              },
              icon: const Icon(Icons.qr_code_scanner),
            ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (showOverview && _chrome != null)
            HostDoorCard(
              accessToken: widget.accessToken,
              chrome: _chrome!,
            ),
          if (showKpis)
            Wrap(
              spacing: 12,
              runSpacing: 8,
              children: [
                if (_t('kpi_joined').isNotEmpty && _insights?['joined'] is num)
                  Text(_join([_t('kpi_joined'), '${_insights?['joined']}'])),
                if (_t('kpi_played').isNotEmpty && _insights?['played'] is num)
                  Text(_join([_t('kpi_played'), '${_insights?['played']}'])),
                if (_t('kpi_games').isNotEmpty && _insights?['games'] is num)
                  Text(_join([_t('kpi_games'), '${_insights?['games']}'])),
                if (_t('kpi_leads').isNotEmpty && _insights?['leads'] is num)
                  Text(_join([_t('kpi_leads'), '${_insights?['leads']}'])),
                if (_t('kpi_unlocked').isNotEmpty &&
                    _insights?['unlocked'] is num)
                  Text(
                      _join([_t('kpi_unlocked'), '${_insights?['unlocked']}'])),
                if (_t('kpi_redeemed').isNotEmpty &&
                    _insights?['redeemed'] is num)
                  Text(
                      _join([_t('kpi_redeemed'), '${_insights?['redeemed']}'])),
                if (_t('kpi_customers').isNotEmpty &&
                    _insights?['customers'] is num)
                  Text(_join(
                      [_t('kpi_customers'), '${_insights?['customers']}'])),
                if (_t('kpi_remaining').isNotEmpty &&
                    _insights?['remaining'] is num)
                  Text(_join(
                      [_t('kpi_remaining'), '${_insights?['remaining']}'])),
                if (page.isEmpty &&
                    _t('kpi_active_passes').isNotEmpty &&
                    _insights?['active_passes'] is num)
                  Text(_join([
                    _t('kpi_active_passes'),
                    '${_insights?['active_passes']}'
                  ])),
                if (page.isEmpty &&
                    _t('kpi_campaign_players').isNotEmpty &&
                    _insights?['campaign_players'] is num)
                  Text(_join([
                    _t('kpi_campaign_players'),
                    '${_insights?['campaign_players']}'
                  ])),
              ],
            ),
          if (showChips)
            Wrap(
              spacing: 8,
              children: [
                for (final tab in [
                  ('setup', 'tab_setup'),
                  ('social', 'tab_social'),
                  ('offers', 'tab_offers'),
                  ('passes', 'tab_passes'),
                  ('report', 'tab_report'),
                ])
                  if (_t(tab.$2).isNotEmpty)
                    ChoiceChip(
                      label: Text(_t(tab.$2)),
                      selected: _tab == tab.$1,
                      onSelected: (_) => setState(() => _tab = tab.$1),
                    ),
              ],
            ),
          if (showSetup) ...[
            if (_t('setup_offers_blurb').isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Text(_t('setup_offers_blurb')),
              ),
            SwitchListTile(
              title: Text(_t('setup_enabled')),
              subtitle: _t('setup_enabled_blurb').isEmpty
                  ? null
                  : Text(_t('setup_enabled_blurb')),
              value: _enabled,
              onChanged: (v) {
                setState(() => _enabled = v);
                unawaited(_refreshPrizeQuote());
              },
            ),
            _field(_sponsor, 'sponsor_name_label', 'sponsor_name_placeholder'),
            if (_t('sponsor_logo_label').isNotEmpty && _dropzoneChrome != null)
              _spaced(
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    MediaDropzone(
                      label: _t('sponsor_logo_label'),
                      chrome: _dropzoneChrome!,
                      previewUrl:
                          _logo.text.trim().isEmpty ? null : _logo.text.trim(),
                      busy: _logoBusy,
                      onClear: _logo.text.trim().isEmpty
                          ? null
                          : () => unawaited(_clearLogo()),
                      onPicked: _uploadLogo,
                    ),
                    if (_t('sponsor_logo_blurb').isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.only(top: 6),
                        child: Text(
                          _t('sponsor_logo_blurb'),
                          style: Theme.of(context).textTheme.bodySmall,
                        ),
                      ),
                  ],
                ),
              )
            else if (_t('sponsor_logo_label').isNotEmpty &&
                !_dropzoneChromeSettled)
              _spaced(const CupCampaignLogoDropzoneSkeleton())
            else if ((_dropzoneChrome?.mediaUploadUnavailable ?? '').isNotEmpty)
              Text(_dropzoneChrome!.mediaUploadUnavailable),
            _area(_message, 'sponsor_message_label',
                'sponsor_message_placeholder'),
            _area(_note, 'post_game_note_label', 'post_game_note_placeholder'),
            SwitchListTile(
              title: Text(_t('points_enabled_label')),
              subtitle: _t('points_enabled_blurb').isEmpty
                  ? null
                  : Text(_t('points_enabled_blurb')),
              value: _points,
              onChanged: (v) => setState(() => _points = v),
            ),
            _field(_pointsName, 'points_name_label', 'points_name_placeholder'),
            _field(_pointsSymbol, 'points_symbol_label',
                'points_symbol_placeholder'),
            _integer(_pointsWin, 'points_per_win_label',
                'points_per_win_placeholder'),
            _integer(_pointsFinish, 'points_for_finish_label',
                'points_for_finish_placeholder'),
            _integer(_pointsInvite, 'points_for_invite_label',
                'points_for_invite_placeholder'),
            _integer(_minMoves, 'min_moves_label', 'min_moves_placeholder'),
            _integer(
                _dailyWin, 'daily_win_cap_label', 'daily_win_cap_placeholder'),
            _integer(_sameOpp, 'same_opponent_cap_label',
                'same_opponent_cap_placeholder'),
            if (_t('same_opponent_protect_blurb').isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Text(_t('same_opponent_protect_blurb')),
              ),
            _integer(_dailyPts, 'daily_points_cap_label',
                'daily_points_cap_placeholder'),
            _integer(_lifePts, 'lifetime_points_cap_label',
                'lifetime_points_cap_placeholder'),
            _integer(_claimCap, 'claim_cap_label', 'claim_cap_placeholder'),
            SwitchListTile(
              title: Text(_t('welcome_back_label')),
              subtitle: _t('welcome_back_blurb').isEmpty
                  ? null
                  : Text(_t('welcome_back_blurb')),
              value: _welcome,
              onChanged: (v) => setState(() => _welcome = v),
            ),
            _integer(_wbDays, 'welcome_back_idle_label',
                'welcome_back_idle_placeholder'),
            _decimal(_wbMult, 'welcome_back_multiplier_label',
                'welcome_back_multiplier_placeholder'),
            if (_prizeQuoteLoading && !_prizeQuoteOn) ...[
              const SizedBox(height: 8),
              const CupCampaignPrizeQuoteSkeleton(),
            ] else if (_prizeQuoteOn &&
                ((_prizeQuoteChrome?['prize_quote_prize'] ?? '') as String)
                    .trim()
                    .isNotEmpty &&
                ((_prizeQuoteChrome?['prize_quote_pay'] ?? '') as String)
                    .trim()
                    .isNotEmpty &&
                ((_prizeQuoteChrome?['prize_quote_players'] ?? '') as String)
                    .trim()
                    .isNotEmpty &&
                ((_prizeQuoteChrome?['prize_quote_commission_fmt'] ?? '')
                        as String)
                    .trim()
                    .isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(
                '${((_prizeQuoteChrome?['prize_quote_prize'] ?? '') as String).trim()}${_t('meta_separator')}${_prizeQuotePrize ?? ''}',
              ),
              Text(
                '${((_prizeQuoteChrome?['prize_quote_commission_fmt'] ?? '') as String).replaceAll('{percent}', '${_prizeQuotePercent ?? ''}').trim()}${_t('meta_separator')}${_prizeQuoteCommission ?? ''}',
              ),
              Text(
                '${((_prizeQuoteChrome?['prize_quote_pay'] ?? '') as String).trim()}${_t('meta_separator')}${_prizeQuotePay ?? ''}',
              ),
              Text(
                '${((_prizeQuoteChrome?['prize_quote_players'] ?? '') as String).trim()}${_t('meta_separator')}${_prizeQuotePlayers ?? ''}',
              ),
            ],
            _spaced(FilledButton(
                onPressed: _actionBusy ? null : _save,
                child: Text(_busyLabel('save_action', 'save_pending')))),
          ],
          if (showSocial && _t('social_setup_title').isNotEmpty) ...[
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: Text(_t('social_setup_title'),
                      style: Theme.of(context).textTheme.titleMedium),
                ),
                if (_t('social_add').isNotEmpty)
                  OutlinedButton.icon(
                    onPressed: _actionBusy
                        ? null
                        : () => setState(() {
                              _socialDrafts = [
                                ..._socialDrafts,
                                _CupSocialEdit.draft(),
                              ];
                            }),
                    icon: const Icon(Icons.add),
                    label: Text(_t('social_add')),
                  ),
              ],
            ),
            if (_t('social_setup_blurb').isNotEmpty)
              Text(_t('social_setup_blurb')),
            if (_socialEdits.isEmpty &&
                _socialDrafts.isEmpty &&
                _t('social_empty').isNotEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 16),
                child: Container(
                  width: double.infinity,
                  padding:
                      const EdgeInsets.symmetric(vertical: 28, horizontal: 16),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: Theme.of(context).dividerColor,
                    ),
                  ),
                  child: Column(
                    children: [
                      Text(_t('social_empty'), textAlign: TextAlign.center),
                      if (_t('social_setup_blurb').isNotEmpty) ...[
                        const SizedBox(height: 4),
                        Text(
                          _t('social_setup_blurb'),
                          textAlign: TextAlign.center,
                          style: Theme.of(context).textTheme.bodySmall,
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            if (_socialEdits.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 12),
                child: Column(
                  children: [
                    for (final row in _socialEdits)
                      Card(
                        margin: const EdgeInsets.only(bottom: 8),
                        child: ListTile(
                          leading: Icon(
                            _socialGlyph(
                              _detectSocialIcon(
                                row.name.text.trim().isEmpty
                                    ? row.platform.text.trim()
                                    : row.name.text.trim(),
                                row.url.text.trim(),
                              ),
                            ),
                          ),
                          title: Text(
                            row.name.text.trim().isEmpty
                                ? (row.platform.text.trim().isEmpty
                                    ? _t('social_name_label')
                                    : row.platform.text.trim())
                                : row.name.text.trim(),
                          ),
                          subtitle: row.url.text.trim().isEmpty
                              ? null
                              : Text(row.url.text.trim()),
                          trailing: row.url.text.trim().isEmpty
                              ? null
                              : IconButton(
                                  tooltip: row.url.text.trim(),
                                  icon: const Icon(Icons.open_in_new),
                                  onPressed: () async {
                                    final uri =
                                        Uri.tryParse(row.url.text.trim());
                                    if (uri == null) return;
                                    await launchUrl(
                                      uri,
                                      mode: LaunchMode.externalApplication,
                                    );
                                  },
                                ),
                        ),
                      ),
                  ],
                ),
              ),
            ..._socialEdits.map(_socialEditor),
            ..._socialDrafts.map(_socialEditor),
            if (_socialMeta != null && _socialMeta!.totalPages > 1)
              SkipPaginationBar(
                meta: _socialMeta!,
                onSkip: (skip) async {
                  _socialSkip = skip;
                  final pageSize = int.tryParse(_t('list_page_size')) ?? 0;
                  if (pageSize > 0) await _loadPaged(pageSize);
                },
              ),
          ],
          if (showOffers) ...[
            const SizedBox(height: 16),
            Text(_t('offers_title'),
                style: Theme.of(context).textTheme.titleMedium),
            _field(_offerTitle, 'offer_title_label', 'offer_title_placeholder'),
            if (_t('offer_description_label').isNotEmpty)
              _area(_offerDesc, 'offer_description_label',
                  'offer_description_placeholder'),
            _select(
              labelKey: 'offer_type_label',
              hintKey: 'offer_type_placeholder',
              value: _offerType,
              options: {
                'percent_off': _t('offer_type_percent'),
                'fixed_off': _t('offer_type_fixed'),
                'free_item': _t('offer_type_free'),
                'perk': _t('offer_type_perk'),
              },
              onPicked: (v) => setState(() => _offerType = v),
            ),
            _integer(_offerWins, 'offer_milestone_label',
                'offer_milestone_placeholder'),
            _integer(_offerCost, 'offer_points_cost_label',
                'offer_points_cost_placeholder'),
            _decimal(
                _offerPct, 'offer_percent_label', 'offer_percent_placeholder'),
            _decimal(
                _offerAmt, 'offer_amount_label', 'offer_amount_placeholder'),
            _decimal(_offerMin, 'offer_min_spend_label',
                'offer_min_spend_placeholder'),
            if (_t('offer_expiry_label').isNotEmpty &&
                _t('offer_expiry_unit_label').isNotEmpty &&
                _t('offer_expiry_none').isNotEmpty &&
                _t('offer_expiry_mode_length').isNotEmpty) ...[
              if (_t('offer_expiry_blurb').isNotEmpty) ...[
                Text(
                  _t('offer_expiry_blurb'),
                  style: Theme.of(context).textTheme.bodySmall,
                ),
                const SizedBox(height: 8),
              ],
              SegmentedButton<String>(
                segments: [
                  ButtonSegment(
                    value: 'none',
                    label: Text(_t('offer_expiry_none')),
                  ),
                  ButtonSegment(
                    value: 'length',
                    label: Text(_t('offer_expiry_mode_length')),
                  ),
                ],
                selected: {_expiryMode},
                onSelectionChanged: (next) {
                  final mode = next.first;
                  setState(() {
                    _expiryMode = mode;
                    if (mode == 'none') _offerExp.clear();
                  });
                },
              ),
              if (_expiryMode == 'length') ...[
                const SizedBox(height: 8),
                Text(_t('offer_expiry_label')),
                const SizedBox(height: 8),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _offerExp,
                        keyboardType: _integerKeyboard,
                        inputFormatters: _integerFormatters,
                        autocorrect: false,
                        enableSuggestions: false,
                        decoration: InputDecoration(
                          labelText: _t('offer_expiry_mode_length'),
                          hintText:
                              _t('offer_expiry_length_placeholder').isEmpty
                                  ? null
                                  : _t('offer_expiry_length_placeholder'),
                          border: const OutlineInputBorder(),
                          suffixIcon: _numberStepper(_offerExp, decimal: false),
                          suffixIconConstraints:
                              const BoxConstraints(minWidth: 40, minHeight: 48),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    SizedBox(
                      width: 120,
                      child: InputDecorator(
                        decoration: InputDecoration(
                          labelText: _t('offer_expiry_unit_label'),
                          hintText: _t('offer_expiry_unit_label'),
                          border: const OutlineInputBorder(),
                        ),
                        child: DropdownButtonHideUnderline(
                          child: DropdownButton<String>(
                            value: {
                              'hours',
                              'days',
                              'weeks',
                              'months',
                            }.contains(_expiryUnit)
                                ? _expiryUnit
                                : 'days',
                            isExpanded: true,
                            isDense: true,
                            onChanged: (v) {
                              if (v == null) return;
                              setState(() => _expiryUnit = v);
                            },
                            items: [
                              DropdownMenuItem(
                                value: 'hours',
                                child: Text(_t('offer_expiry_unit_hours')),
                              ),
                              DropdownMenuItem(
                                value: 'days',
                                child: Text(_t('offer_expiry_unit_days')),
                              ),
                              DropdownMenuItem(
                                value: 'weeks',
                                child: Text(_t('offer_expiry_unit_weeks')),
                              ),
                              DropdownMenuItem(
                                value: 'months',
                                child: Text(_t('offer_expiry_unit_months')),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ],
            _integer(_offerCap, 'offer_cap_label', 'offer_cap_placeholder'),
            _area(_offerNote, 'offer_note_label', 'offer_note_placeholder'),
            SwitchListTile(
              title: Text(_t('offer_once_label')),
              subtitle: _t('offer_once_blurb').isEmpty
                  ? null
                  : Text(_t('offer_once_blurb')),
              value: _onePerPlayer,
              onChanged: (v) => setState(() => _onePerPlayer = v),
            ),
            if (_t('offer_active_label').isNotEmpty)
              SwitchListTile(
                title: Text(_t('offer_active_label')),
                subtitle: _t('offer_active_blurb').isEmpty
                    ? null
                    : Text(_t('offer_active_blurb')),
                value: _offerActive,
                onChanged: (v) => setState(() => _offerActive = v),
              ),
            FilledButton(
                onPressed: _actionBusy ? null : _saveOffer,
                child: Text(_busyLabel('save_action', 'save_pending'))),
            ..._offers.whereType<Map<String, dynamic>>().map(
                  (o) => ListTile(
                    title: Text((o['title'] ?? '').toString()),
                    subtitle: o['active'] == true &&
                            _t('offer_active_label').isNotEmpty
                        ? Text(_t('offer_active_label'))
                        : null,
                    trailing: Wrap(
                      spacing: 4,
                      children: [
                        if (_t('edit_action').isNotEmpty)
                          TextButton(
                            onPressed: () => _editOffer(o),
                            child: Text(_t('edit_action')),
                          ),
                        if (_t('delete_action').isNotEmpty)
                          TextButton(
                            onPressed: _actionBusy
                                ? null
                                : () async {
                                    final id =
                                        (o['id'] ?? '').toString().trim();
                                    if (id.isEmpty) return;
                                    if (!await _confirmDelete(
                                        'offer_delete_confirm')) {
                                      return;
                                    }
                                    if (!mounted || _actionBusy) return;
                                    setState(() => _actionBusy = true);
                                    try {
                                      final res = await http.delete(
                                        Uri.parse(
                                          '${widget.config.restUrl}/cup-campaigns/${widget.entityKind}/${widget.entityId}/offers/$id',
                                        ),
                                        headers: _headers,
                                      );
                                      if (!await _ok(res)) {
                                        return;
                                      }
                                      await _load(revalidate: true);
                                    } finally {
                                      if (mounted) {
                                        setState(() => _actionBusy = false);
                                      }
                                    }
                                  },
                            child: Text(
                                _busyLabel('delete_action', 'delete_pending')),
                          ),
                      ],
                    ),
                  ),
                ),
          ],
          if (showSetup) ...[
            const SizedBox(height: 16),
            Text(_t('flash_title'),
                style: Theme.of(context).textTheme.titleMedium),
            _field(_flashTitle, 'flash_name_label', 'flash_name_placeholder'),
            _decimal(_flashMult, 'flash_multiplier_label',
                'flash_multiplier_placeholder'),
            if (_t('flash_start_label').isNotEmpty)
              _dateTime(
                  _flashStart, 'flash_start_label', 'flash_start_placeholder'),
            if (_t('flash_end_label').isNotEmpty)
              _dateTime(_flashEnd, 'flash_end_label', 'flash_end_placeholder'),
            if (_t('flash_weekdays_label').isNotEmpty) ...[
              Text(_t('flash_weekdays_label')),
              if (_t('flash_weekdays_blurb').isNotEmpty)
                Text(
                  _t('flash_weekdays_blurb'),
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final day in [
                    (0, 'flash_day_sun'),
                    (1, 'flash_day_mon'),
                    (2, 'flash_day_tue'),
                    (3, 'flash_day_wed'),
                    (4, 'flash_day_thu'),
                    (5, 'flash_day_fri'),
                    (6, 'flash_day_sat'),
                  ])
                    if (_t(day.$2).isNotEmpty)
                      _flashDays.contains(day.$1)
                          ? FilledButton(
                              onPressed: () =>
                                  setState(() => _flashDays.remove(day.$1)),
                              child: Text(_t(day.$2)),
                            )
                          : OutlinedButton(
                              onPressed: () =>
                                  setState(() => _flashDays.add(day.$1)),
                              child: Text(_t(day.$2)),
                            ),
                ],
              ),
            ],
            if (_t('flash_active_label').isNotEmpty)
              SwitchListTile(
                title: Text(_t('flash_active_label')),
                subtitle: _t('flash_active_blurb').isEmpty
                    ? null
                    : Text(_t('flash_active_blurb')),
                value: _flashActive,
                onChanged: (v) => setState(() => _flashActive = v),
              ),
            FilledButton(
              onPressed: _actionBusy
                  ? null
                  : () async {
                      if (_actionBusy) return;
                      setState(() => _actionBusy = true);
                      try {
                        final res = await http.post(
                          Uri.parse(
                            '${widget.config.restUrl}/cup-campaigns/${widget.entityKind}/${widget.entityId}/flash',
                          ),
                          headers: _headers,
                          body: jsonEncode({
                            if (_flashId.trim().isNotEmpty)
                              'id': _flashId.trim(),
                            'title': _flashTitle.text.trim(),
                            'multiplier':
                                double.tryParse(_flashMult.text.trim()),
                            'active': _flashActive,
                            'weekdays': _flashDays.toList()..sort(),
                            if (_flashStart.text.trim().isNotEmpty)
                              'starts_at':
                                  parseFlexibleDateTime(_flashStart.text)
                                      ?.toUtc()
                                      .toIso8601String(),
                            if (_flashEnd.text.trim().isNotEmpty)
                              'ends_at': parseFlexibleDateTime(_flashEnd.text)
                                  ?.toUtc()
                                  .toIso8601String(),
                          }),
                        );
                        if (!await _ok(res)) return;
                        _flashId = '';
                        _flashTitle.clear();
                        _flashMult.clear();
                        _flashStart.clear();
                        _flashEnd.clear();
                        _flashDays.clear();
                        _flashActive = true;
                        await _load(revalidate: true);
                      } finally {
                        if (mounted) setState(() => _actionBusy = false);
                      }
                    },
              child: Text(_busyLabel('save_action', 'save_pending')),
            ),
            ..._flash.whereType<Map<String, dynamic>>().map(
                  (row) => ListTile(
                    title: Text((row['title'] ?? '').toString()),
                    subtitle: Text(
                      _join([
                        '${row['multiplier'] ?? ''}',
                        if (row['active'] == true &&
                            _t('flash_active_label').isNotEmpty)
                          _t('flash_active_label'),
                      ]),
                    ),
                    trailing: Wrap(
                      spacing: 4,
                      children: [
                        if (_t('edit_action').isNotEmpty)
                          TextButton(
                            onPressed: () => _editFlash(row),
                            child: Text(_t('edit_action')),
                          ),
                        if (_t('delete_action').isNotEmpty)
                          TextButton(
                            onPressed: _actionBusy
                                ? null
                                : () async {
                                    final id =
                                        (row['id'] ?? '').toString().trim();
                                    if (id.isEmpty) return;
                                    if (!await _confirmDelete(
                                        'flash_delete_confirm')) {
                                      return;
                                    }
                                    if (!mounted || _actionBusy) return;
                                    setState(() => _actionBusy = true);
                                    try {
                                      final res = await http.delete(
                                        Uri.parse(
                                          '${widget.config.restUrl}/cup-campaigns/${widget.entityKind}/${widget.entityId}/flash/$id',
                                        ),
                                        headers: _headers,
                                      );
                                      if (!await _ok(res)) return;
                                      await _load(revalidate: true);
                                    } finally {
                                      if (mounted) {
                                        setState(() => _actionBusy = false);
                                      }
                                    }
                                  },
                            child: Text(
                                _busyLabel('delete_action', 'delete_pending')),
                          ),
                      ],
                    ),
                  ),
                ),
          ],
          if (showPasses) ...[
            const SizedBox(height: 16),
            if (_t('redeem_nav').isNotEmpty)
              Align(
                alignment: Alignment.centerLeft,
                child: OutlinedButton(
                  onPressed: () async {
                    await Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => CupCampaignRedeemPage(
                          accessToken: widget.accessToken,
                          config: widget.config,
                        ),
                      ),
                    );
                    if (mounted) await _load(revalidate: true);
                  },
                  child: Text(_t('redeem_nav')),
                ),
              ),
            if (_t('redeem_nav').isNotEmpty) const SizedBox(height: 16),
            Text(_t('adjust_action'),
                style: Theme.of(context).textTheme.titleMedium),
            if (_adjustUserName.trim().isNotEmpty) ...[
              Text(_adjustUserName),
              if (_t('adjust_user_clear').isNotEmpty)
                Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton(
                    onPressed: () => setState(() {
                      _adjustUser.clear();
                      _adjustUserQuery.clear();
                      _adjustUserName = '';
                    }),
                    child: Text(_t('adjust_user_clear')),
                  ),
                ),
            ],
            _spaced(
              TextField(
                controller: _adjustUserQuery,
                onChanged: (_) => setState(() {}),
                decoration:
                    _decoration('adjust_user_label', 'adjust_user_placeholder'),
              ),
            ),
            ..._allMembers
                .whereType<Map<String, dynamic>>()
                .where((m) {
                  final q = _adjustUserQuery.text.trim().toLowerCase();
                  if (q.isEmpty) return false;
                  return (m['username'] ?? '')
                      .toString()
                      .toLowerCase()
                      .contains(q);
                })
                .take(8)
                .map(
                  (m) => ListTile(
                    title: Text((m['username'] ?? '').toString()),
                    onTap: () => setState(() {
                      _adjustUser.text = (m['user_id'] ?? '').toString();
                      _adjustUserName = (m['username'] ?? '').toString();
                      _adjustUserQuery.clear();
                    }),
                  ),
                ),
            if (_adjustUserQuery.text.trim().isNotEmpty &&
                _allMembers.whereType<Map<String, dynamic>>().where((m) {
                  final q = _adjustUserQuery.text.trim().toLowerCase();
                  return (m['username'] ?? '')
                      .toString()
                      .toLowerCase()
                      .contains(q);
                }).isEmpty &&
                _t('adjust_user_empty').isNotEmpty)
              Text(_t('adjust_user_empty')),
            _spaced(
              TextField(
                controller: _adjustDelta,
                keyboardType:
                    const TextInputType.numberWithOptions(signed: true),
                inputFormatters: _signedFormatters,
                autocorrect: false,
                enableSuggestions: false,
                decoration: _decoration(
                  'adjust_delta_label',
                  'adjust_delta_placeholder',
                ).copyWith(
                  suffixIcon: _numberStepper(
                    _adjustDelta,
                    decimal: false,
                    allowNegative: true,
                  ),
                  suffixIconConstraints:
                      const BoxConstraints(minWidth: 40, minHeight: 48),
                ),
              ),
            ),
            _area(_adjustReason, 'adjust_reason_label',
                'adjust_reason_placeholder'),
            const SizedBox(height: 12),
            FilledButton(
              onPressed: _actionBusy
                  ? null
                  : () async {
                      if (_actionBusy) return;
                      setState(() => _actionBusy = true);
                      try {
                        final res = await http.post(
                          Uri.parse(
                            '${widget.config.restUrl}/cup-campaigns/${widget.entityKind}/${widget.entityId}/adjust',
                          ),
                          headers: _headers,
                          body: jsonEncode({
                            'user_id': _adjustUser.text.trim(),
                            'delta': int.tryParse(_adjustDelta.text.trim()),
                            'reason': _adjustReason.text.trim(),
                          }),
                        );
                        if (!await _ok(res)) return;
                        _adjustUser.clear();
                        _adjustUserQuery.clear();
                        _adjustUserName = '';
                        await _load(revalidate: true);
                      } finally {
                        if (mounted) setState(() => _actionBusy = false);
                      }
                    },
              child: Text(_busyLabel('adjust_action', 'adjust_pending')),
            ),
            const SizedBox(height: 16),
            CupCampaignCloseout(
              accessToken: widget.accessToken,
              config: widget.config,
              chrome: _chrome ?? const {},
              titleKey: 'redeem_title',
              showBlurb: false,
              codeController: _code,
              onRedeemed: () => _load(revalidate: true),
            ),
            Wrap(
              spacing: 8,
              children: [
                if (_t('expire_action').isNotEmpty)
                  OutlinedButton(
                    onPressed: _actionBusy
                        ? null
                        : () async {
                            if (_actionBusy) return;
                            setState(() => _actionBusy = true);
                            try {
                              final res = await http.post(
                                Uri.parse(
                                    '${widget.config.restUrl}/cup-campaigns/passes/expire'),
                                headers: _headers,
                                body: jsonEncode({'code': _code.text.trim()}),
                              );
                              if (!await _ok(res)) return;
                              await _load(revalidate: true);
                            } finally {
                              if (mounted) setState(() => _actionBusy = false);
                            }
                          },
                    child: Text(_busyLabel('expire_action', 'expire_pending')),
                  ),
              ],
            ),
            if (_t('reverse_action').isNotEmpty) ...[
              _area(_reverseReason, 'reverse_reason_label',
                  'reverse_reason_placeholder'),
              const SizedBox(height: 8),
              OutlinedButton(
                onPressed: _actionBusy
                    ? null
                    : () async {
                        if (_reverseReason.text.trim().isEmpty || _actionBusy) {
                          return;
                        }
                        setState(() => _actionBusy = true);
                        try {
                          final res = await http.post(
                            Uri.parse(
                                '${widget.config.restUrl}/cup-campaigns/passes/reverse'),
                            headers: _headers,
                            body: jsonEncode({
                              'code': _code.text.trim(),
                              'reason': _reverseReason.text.trim(),
                            }),
                          );
                          if (!await _ok(res)) return;
                          _reverseReason.clear();
                          await _load(revalidate: true);
                        } finally {
                          if (mounted) setState(() => _actionBusy = false);
                        }
                      },
                child: Text(_busyLabel('reverse_action', 'reverse_pending')),
              ),
            ],
            if (_t('search_passes_placeholder').isNotEmpty) ...[
              const SizedBox(height: 12),
              TextField(
                controller: _passSearch,
                decoration: InputDecoration(
                  hintText: _t('search_passes_placeholder'),
                  helperText: _t('search_passes_blurb').isEmpty
                      ? null
                      : _t('search_passes_blurb'),
                  helperMaxLines: 4,
                  border: const OutlineInputBorder(),
                ),
                onChanged: (value) {
                  _passSearchDebounce?.cancel();
                  _passSearchDebounce =
                      Timer(const Duration(milliseconds: 250), () {
                    _passQ = value;
                    _passSkip = 0;
                    final pageSize = int.tryParse(_t('list_page_size')) ?? 0;
                    if (pageSize > 0) unawaited(_loadPaged(pageSize));
                  });
                },
              ),
            ],
            if (_t('col_status').isNotEmpty &&
                _t('filter_status_all').isNotEmpty &&
                _t('pass_active').isNotEmpty &&
                _t('pass_used').isNotEmpty &&
                _t('pass_expired').isNotEmpty) ...[
              _select(
                labelKey: 'col_status',
                hintKey: 'filter_status_all',
                value: _passStatusFilter,
                options: {
                  'all': _t('filter_status_all'),
                  'active': _t('pass_active'),
                  'used': _t('pass_used'),
                  'expired': _t('pass_expired'),
                },
                onPicked: (value) {
                  setState(() => _passStatusFilter = value);
                  _passSkip = 0;
                  final pageSize = int.tryParse(_t('list_page_size')) ?? 0;
                  if (pageSize > 0) unawaited(_loadPaged(pageSize));
                },
              ),
            ],
            if (_passes.isEmpty && _t('empty_passes').isNotEmpty)
              Text(_t('empty_passes')),
            ..._passes.whereType<Map<String, dynamic>>().map(
                  (p) => ListTile(
                    title: Text((p['title'] ?? '').toString()),
                    subtitle: Text(
                      _join([
                        (p['username'] ?? '').toString(),
                        _passStatus((p['status'] ?? '').toString()),
                        (p['code'] ?? '').toString(),
                      ]),
                    ),
                  ),
                ),
            if (_passMeta != null && _passMeta!.totalPages > 1)
              SkipPaginationBar(
                meta: _passMeta!,
                onSkip: (skip) async {
                  _passSkip = skip;
                  final pageSize = int.tryParse(_t('list_page_size')) ?? 0;
                  if (pageSize > 0) await _loadPaged(pageSize);
                },
              ),
          ],
          if (showReport) ...[
            if (_t('members_title').isNotEmpty) ...[
              const SizedBox(height: 16),
              Text(_t('members_title'),
                  style: Theme.of(context).textTheme.titleMedium),
              ..._members.whereType<Map<String, dynamic>>().map(
                    (m) => ListTile(
                      title: Text((m['username'] ?? '').toString()),
                      subtitle: Text(
                        _join([
                          if (m['wins'] is num &&
                              _t('member_wins_label').isNotEmpty)
                            _join([_t('member_wins_label'), '${m['wins']}']),
                          if (m['points_balance'] is num &&
                              _t('member_points_label').isNotEmpty)
                            _join([
                              _t('member_points_label'),
                              '${m['points_balance']}'
                            ]),
                        ]),
                      ),
                    ),
                  ),
              if (_memberMeta != null && _memberMeta!.totalPages > 1)
                SkipPaginationBar(
                  meta: _memberMeta!,
                  onSkip: (skip) async {
                    _memberSkip = skip;
                    final pageSize = int.tryParse(_t('list_page_size')) ?? 0;
                    if (pageSize > 0) await _loadPaged(pageSize);
                  },
                ),
            ],
            if (_t('invites_title').isNotEmpty) ...[
              const SizedBox(height: 16),
              Text(_t('invites_title'),
                  style: Theme.of(context).textTheme.titleMedium),
              ..._invites.whereType<Map<String, dynamic>>().map(
                    (row) => ListTile(
                      title: Text(
                        _join([
                          (row['inviter_username'] ?? '').toString(),
                          (row['invitee_username'] ?? '').toString(),
                        ]),
                      ),
                    ),
                  ),
              if (_inviteMeta != null && _inviteMeta!.totalPages > 1)
                SkipPaginationBar(
                  meta: _inviteMeta!,
                  onSkip: (skip) async {
                    _inviteSkip = skip;
                    final pageSize = int.tryParse(_t('list_page_size')) ?? 0;
                    if (pageSize > 0) await _loadPaged(pageSize);
                  },
                ),
            ],
            if (_t('ledger_title').isNotEmpty) ...[
              const SizedBox(height: 16),
              Text(_t('ledger_title'),
                  style: Theme.of(context).textTheme.titleMedium),
              ..._ledger.whereType<Map<String, dynamic>>().map(
                    (row) => ListTile(
                      title: Text((row['username'] ?? '').toString()),
                      subtitle: Text(
                        _join([
                          if ((row['source'] ?? '')
                                  .toString()
                                  .trim()
                                  .isNotEmpty &&
                              _t('ledger_source_label').isNotEmpty)
                            _join([
                              _t('ledger_source_label'),
                              (row['source'] ?? '').toString()
                            ]),
                          if (row['points'] is num &&
                              _t('ledger_points_label').isNotEmpty)
                            _join([
                              _t('ledger_points_label'),
                              '${row['points']}'
                            ]),
                          if ((row['source'] ?? '').toString() == 'adjust')
                            (row['source_id'] ?? '').toString(),
                        ]),
                      ),
                    ),
                  ),
              if (_ledgerMeta != null && _ledgerMeta!.totalPages > 1)
                SkipPaginationBar(
                  meta: _ledgerMeta!,
                  onSkip: (skip) async {
                    _ledgerSkip = skip;
                    final pageSize = int.tryParse(_t('list_page_size')) ?? 0;
                    if (pageSize > 0) await _loadPaged(pageSize);
                  },
                ),
            ],
          ],
        ],
      ),
    );
  }
}

class _CupSocialEdit {
  _CupSocialEdit({
    required this.id,
    required this.draft,
    required String platform,
    required String name,
    required String url,
    required String points,
    required this.active,
  })  : platform = TextEditingController(text: platform),
        name = TextEditingController(text: name),
        url = TextEditingController(text: url),
        points = TextEditingController(text: points),
        originalPlatform = platform,
        originalName = name,
        originalUrl = url,
        originalPoints = points,
        originalActive = active;

  factory _CupSocialEdit.fromMap(Map<String, dynamic> map) {
    return _CupSocialEdit(
      id: (map['id'] ?? '').toString(),
      draft: false,
      platform: (map['platform_key'] ?? '').toString(),
      name: (map['name'] ?? '').toString(),
      url: (map['url'] ?? '').toString(),
      points: map['points'] == null ? '' : '${map['points']}',
      active: map['active'] != false,
    );
  }

  factory _CupSocialEdit.draft() {
    return _CupSocialEdit(
      id: '',
      draft: true,
      platform: '',
      name: '',
      url: '',
      points: '',
      active: true,
    );
  }

  final String id;
  final bool draft;
  final TextEditingController platform;
  final TextEditingController name;
  final TextEditingController url;
  final TextEditingController points;
  bool active;
  final String originalPlatform;
  final String originalName;
  final String originalUrl;
  final String originalPoints;
  final bool originalActive;

  void restore() {
    platform.text = originalPlatform;
    name.text = originalName;
    url.text = originalUrl;
    points.text = originalPoints;
    active = originalActive;
  }

  void dispose() {
    platform.dispose();
    name.dispose();
    url.dispose();
    points.dispose();
  }
}
