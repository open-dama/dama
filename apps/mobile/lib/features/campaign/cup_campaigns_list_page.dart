import 'dart:async';
import 'dart:convert';

import 'package:dama_mobile/core/cache/query_cache.dart';
import 'package:dama_mobile/core/cache/skip_store.dart';
import 'package:dama_mobile/core/network/api_config.dart';
import 'package:dama_mobile/core/types/types.dart';
import 'package:dama_mobile/core/ui/shimmer_skeletons.dart';
import 'package:dama_mobile/core/ui/skip_pagination_bar.dart';
import 'package:dama_mobile/features/campaign/cup_campaign_manage_page.dart';
import 'package:dama_mobile/features/campaign/cup_campaign_redeem_page.dart';
import 'package:dama_mobile/features/campaign/host_door_card.dart';
import 'package:dama_mobile/features/leaderboard/leaderboard_cubit.dart'
    show SkipMeta;
import 'package:dama_mobile/core/ui/chrome_select_sheet.dart';
import 'package:dama_mobile/features/notifications/notification_inbox_live.dart';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

class CupCampaignsListPage extends StatefulWidget {
  const CupCampaignsListPage({
    super.key,
    required this.accessToken,
    required this.config,
  });

  final String accessToken;
  final ApiConfig config;

  @override
  State<CupCampaignsListPage> createState() => _CupCampaignsListPageState();
}

class _CupCampaignsListPageState extends State<CupCampaignsListPage> {
  Map<String, dynamic>? _chrome;
  List<dynamic> _rows = const [];
  SkipMeta? _meta;
  int _skip = 0;
  bool _loading = true;
  bool _enabled = false;
  String _error = '';
  String _q = '';
  String _enabledFilter = 'all';
  String _redeemHref = '';
  List<ClientNavLink> _campaignChildren = const [];
  String _opsPage = 'overview';
  Timer? _searchDebounce;
  final _search = TextEditingController();
  static const _skipKey = 'host_campaigns';
  bool _painted = false;
  bool _actionBusy = false;
  StreamSubscription<void>? _live;

  String _t(String key) => ((_chrome?[key] ?? '') as String).trim();

  String _opsPageFromHref(String href) {
    final path = href.trim().split('?').first.replaceAll(RegExp(r'/+$'), '');
    if (path.isEmpty) return '';
    final parts = path.split('/').where((part) => part.isNotEmpty).toList();
    if (parts.isEmpty) return '';
    final last = parts.last;
    const pages = {
      'overview',
      'setup',
      'social',
      'offers',
      'passes',
      'report',
    };
    return pages.contains(last) ? last : '';
  }

  List<ClientNavLink> _findCampaignChildren(List<ClientNavLink> links) {
    for (final link in links) {
      if (link.routeKey.trim() == 'events_campaigns') {
        return link.children
            .where((child) =>
                child.title.trim().isNotEmpty &&
                _opsPageFromHref(child.href ?? '').isNotEmpty)
            .toList();
      }
      final nested = _findCampaignChildren(link.children);
      if (nested.isNotEmpty) return nested;
    }
    return const [];
  }

  int get _pageSize => int.tryParse(_t('list_page_size')) ?? 0;

  String get _cacheKey =>
      CacheKeys.cupCampaign(widget.accessToken, 'host-list');

  bool? _tabVisible;

  @override
  void initState() {
    super.initState();
    _skip = SkipStore.read(_skipKey);
    _paintCached();
    _load();
    _live = NotificationInboxLive.changes.listen((_) {
      if (mounted) unawaited(_load());
    });
  }

  bool _routeCovered = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final current = ModalRoute.of(context)?.isCurrent ?? true;
    if (!current) {
      _routeCovered = true;
    } else if (_routeCovered) {
      _routeCovered = false;
      unawaited(_load());
    }
    final visible = TickerMode.of(context);
    if (_tabVisible == false && visible) {
      unawaited(_load());
    }
    _tabVisible = visible;
  }

  void _paintCached() {
    final cached = QueryCache.read<Map<String, Object?>>(
      _cacheKey,
      allowStale: true,
    );
    if (cached == null || cached['skip'] != _skip) return;
    _chrome = cached['chrome'] as Map<String, dynamic>?;
    _rows = cached['rows'] as List<dynamic>;
    _meta = cached['meta'] as SkipMeta?;
    _enabled = cached['enabled'] as bool;
    _redeemHref = cached['redeemHref'] as String;
    _loading = false;
    _painted = true;
  }

  @override
  void dispose() {
    _searchDebounce?.cancel();
    unawaited(_live?.cancel());
    _search.dispose();
    super.dispose();
  }

  Future<void> _openManage(String kind, String id, String page) async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => CupCampaignManagePage(
          accessToken: widget.accessToken,
          config: widget.config,
          entityKind: kind,
          entityId: id,
          page: page,
        ),
      ),
    );
    if (!mounted) return;
    await _load();
  }

  Future<bool> _confirm(String body, String confirmLabel) async {
    if (body.isEmpty || confirmLabel.isEmpty || _t('cancel_action').isEmpty) {
      return false;
    }
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        content: Text(body),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(_t('cancel_action')),
          ),
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: Text(confirmLabel),
          ),
        ],
      ),
    );
    return ok == true;
  }

  Future<void> _confirmToggle(String kind, String id, bool enabled) async {
    final body = enabled ? _t('turn_on_confirm') : _t('turn_off_confirm');
    final label = enabled ? _t('turn_on_action') : _t('turn_off_action');
    if (!await _confirm(body, label) || !mounted || _actionBusy) return;
    setState(() => _actionBusy = true);
    try {
      final res = await http.put(
        Uri.parse('${widget.config.restUrl}/cup-campaigns/$kind/$id/enabled'),
        headers: {
          'Authorization': 'Bearer ${widget.accessToken}',
          'Content-Type': 'application/json',
        },
        body: jsonEncode({'enabled': enabled}),
      );
      if (!mounted) return;
      if (res.statusCode >= 300) {
        final msg = _t('load_failed');
        if (msg.isNotEmpty) {
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text(msg)));
        }
        return;
      }
      QueryCache.invalidatePrefix(CacheKeys.cupCampaigns);
      unawaited(_load(skip: _skip));
    } finally {
      if (mounted) setState(() => _actionBusy = false);
    }
  }

  Future<void> _confirmDelete(String kind, String id) async {
    if (!await _confirm(
            _t('delete_campaign_confirm'), _t('delete_campaign_action')) ||
        !mounted ||
        _actionBusy) {
      return;
    }
    setState(() => _actionBusy = true);
    try {
      final res = await http.delete(
        Uri.parse('${widget.config.restUrl}/cup-campaigns/$kind/$id/manage'),
        headers: {'Authorization': 'Bearer ${widget.accessToken}'},
      );
      if (!mounted) return;
      if (res.statusCode >= 300) {
        var key = '';
        try {
          final map = jsonDecode(res.body);
          if (map is Map) key = (map['error_key'] ?? '').toString();
        } catch (_) {}
        final msg = _t(key).isNotEmpty ? _t(key) : _t('load_failed');
        if (msg.isNotEmpty) {
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text(msg)));
        }
        return;
      }
      QueryCache.invalidatePrefix(CacheKeys.cupCampaigns);
      unawaited(_load(skip: _skip));
    } finally {
      if (mounted) setState(() => _actionBusy = false);
    }
  }

  Future<void> _load({int? skip}) async {
    final nextSkip = skip ?? _skip;
    // A failed background revalidation keeps the cached rows on screen.
    final silent = _painted;
    try {
      final chromeRes = await http.get(
        Uri.parse('${widget.config.restUrl}/public/cup-campaign-chrome'),
      );
      if (chromeRes.statusCode < 300) {
        final map = jsonDecode(chromeRes.body);
        if (map is Map) _chrome = Map<String, dynamic>.from(map);
      }
      try {
        final navRes = await http.get(
          Uri.parse('${widget.config.restUrl}/platform/client-nav'),
        );
        if (navRes.statusCode < 300) {
          final navMap = jsonDecode(navRes.body) as Map<String, dynamic>;
          final payload = ClientNavPayload.fromJson(navMap);
          String findRedeem(List<ClientNavLink> links) {
            for (final link in links) {
              if (link.routeKey.trim() == 'events_redeem') {
                final href = (link.href ?? '').trim();
                if (href.isNotEmpty) return href;
              }
              final nested = findRedeem(link.children);
              if (nested.isNotEmpty) return nested;
            }
            return '';
          }

          final redeem = findRedeem(payload.bottomNav.events);
          if (redeem.isNotEmpty) {
            _redeemHref = redeem;
          } else {
            final eventsRaw = navMap['events'];
            if (eventsRaw is List) {
              _redeemHref = findRedeem(
                eventsRaw
                    .whereType<Map>()
                    .map((row) =>
                        ClientNavLink.fromJson(Map<String, dynamic>.from(row)))
                    .toList(),
              );
            }
          }
          final children = _findCampaignChildren(payload.bottomNav.events);
          if (children.isNotEmpty) {
            _campaignChildren = children;
          } else {
            final eventsRaw = navMap['events'];
            if (eventsRaw is List) {
              _campaignChildren = _findCampaignChildren(
                eventsRaw
                    .whereType<Map>()
                    .map((row) =>
                        ClientNavLink.fromJson(Map<String, dynamic>.from(row)))
                    .toList(),
              );
            }
          }
        }
      } catch (_) {}
      final pageSize = _pageSize;
      if (pageSize < 1) {
        if (!mounted || silent) return;
        setState(() {
          _loading = false;
          _error = _t('chrome_unavailable');
        });
        return;
      }
      final q = _q.trim();
      final uri = Uri.parse('${widget.config.restUrl}/cup-campaigns/mine')
          .replace(queryParameters: {
        'skip': '$nextSkip',
        'limit': '$pageSize',
        if (q.isNotEmpty) 'q': q,
        if (_enabledFilter == 'on') 'enabled': 'true',
        if (_enabledFilter == 'off') 'enabled': 'false',
      });
      final res = await http.get(
        uri,
        headers: {'Authorization': 'Bearer ${widget.accessToken}'},
      );
      if (!mounted) return;
      if (res.statusCode >= 300) {
        if (silent) return;
        setState(() {
          _loading = false;
          _error = _t('load_failed');
        });
        return;
      }
      final map = jsonDecode(res.body) as Map<String, dynamic>;
      final metaRaw = map['meta'];
      setState(() {
        _skip = nextSkip;
        unawaited(SkipStore.write(_skipKey, nextSkip));
        _loading = false;
        _painted = true;
        _error = '';
        _enabled = map['platform_enabled'] == true;
        _chrome = (map['chrome'] as Map?)?.cast<String, dynamic>() ?? _chrome;
        _rows = map['campaigns'] as List<dynamic>? ?? const [];
        _meta = metaRaw is Map
            ? SkipMeta.fromJson(Map<String, dynamic>.from(metaRaw))
            : null;
      });
      // Search and filter reset on a new visit, so cache the unfiltered view.
      if (q.isEmpty && _enabledFilter == 'all') {
        QueryCache.write(_cacheKey, <String, Object?>{
          'skip': nextSkip,
          'chrome': _chrome,
          'rows': _rows,
          'meta': _meta,
          'enabled': _enabled,
          'redeemHref': _redeemHref,
        });
      }
    } catch (_) {
      if (!mounted || silent) return;
      setState(() {
        _loading = false;
        _error = _t('load_failed');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const CampaignListPageSkeleton(
        showStatusFilter: true,
        showOpsChips: true,
      );
    }
    if (_error.isNotEmpty) {
      return Center(child: Text(_error, textAlign: TextAlign.center));
    }
    if (!_enabled) {
      final msg = _t('campaign_off');
      return Center(child: Text(msg, textAlign: TextAlign.center));
    }
    final title =
        _t('list_nav').isNotEmpty ? _t('list_nav') : _t('campaigns_nav');
    if (title.isEmpty) {
      final msg = _t('chrome_unavailable');
      return msg.isEmpty
          ? const SizedBox.shrink()
          : Center(child: Text(msg, textAlign: TextAlign.center));
    }
    return RefreshIndicator(
      onRefresh: () => _load(skip: _skip),
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (title.isNotEmpty)
            Text(title, style: Theme.of(context).textTheme.titleLarge),
          if (_t('host_campaigns_blurb').isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(_t('host_campaigns_blurb')),
          ],
          if (_t('pick_cup_blurb').isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(_t('pick_cup_blurb')),
          ],
          if (_opsPage == 'overview' && _chrome != null) ...[
            const SizedBox(height: 12),
            HostDoorCard(
              accessToken: widget.accessToken,
              chrome: _chrome!,
            ),
          ],
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              if (_campaignChildren.isNotEmpty)
                for (final child in _campaignChildren)
                  ChoiceChip(
                    label: Text(child.title),
                    selected: _opsPage == _opsPageFromHref(child.href ?? ''),
                    onSelected: (_) {
                      final page = _opsPageFromHref(child.href ?? '');
                      if (page.isEmpty) return;
                      setState(() => _opsPage = page);
                    },
                  )
              else
                for (final item in [
                  ('overview', 'overview_nav'),
                  ('setup', 'setup_nav'),
                  ('social', 'social_nav'),
                  ('offers', 'offers_nav'),
                  ('passes', 'passes_nav'),
                  ('report', 'report_nav'),
                ])
                  if (_t(item.$2).isNotEmpty)
                    ChoiceChip(
                      label: Text(_t(item.$2)),
                      selected: _opsPage == item.$1,
                      onSelected: (_) => setState(() => _opsPage = item.$1),
                    ),
              if (_t('redeem_nav').isNotEmpty && _redeemHref.isNotEmpty)
                OutlinedButton(
                  onPressed: () {
                    unawaited(() async {
                      await Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => CupCampaignRedeemPage(
                            accessToken: widget.accessToken,
                            config: widget.config,
                          ),
                        ),
                      );
                      if (!mounted) return;
                      await _load();
                    }());
                  },
                  child: Text(_t('redeem_nav')),
                ),
            ],
          ),
          if (_t('search_placeholder').isNotEmpty) ...[
            const SizedBox(height: 16),
            TextField(
              controller: _search,
              decoration: InputDecoration(
                hintText: _t('search_placeholder'),
                helperText:
                    _t('search_blurb').isEmpty ? null : _t('search_blurb'),
                helperMaxLines: 4,
                border: const OutlineInputBorder(),
              ),
              onChanged: (value) {
                _searchDebounce?.cancel();
                _searchDebounce = Timer(const Duration(milliseconds: 250), () {
                  _q = value;
                  unawaited(SkipStore.clear(_skipKey));
                  unawaited(_load(skip: 0));
                });
              },
            ),
          ],
          if (_t('col_status').isNotEmpty &&
              _t('filter_all').isNotEmpty &&
              _t('filter_on').isNotEmpty &&
              _t('filter_off').isNotEmpty) ...[
            const SizedBox(height: 12),
            ChromeSelectField(
              label: _t('col_status'),
              valueLabel: _t(switch (_enabledFilter) {
                'on' => 'filter_on',
                'off' => 'filter_off',
                _ => 'filter_all',
              }),
              onTap: () async {
                final value = await showChromeOptionSheet<String>(
                  context: context,
                  title: _t('col_status'),
                  selected: _enabledFilter,
                  options: [
                    ChromeSelectOption(value: 'all', label: _t('filter_all')),
                    ChromeSelectOption(value: 'on', label: _t('filter_on')),
                    ChromeSelectOption(value: 'off', label: _t('filter_off')),
                  ],
                );
                if (value == null || !mounted) return;
                setState(() => _enabledFilter = value);
                unawaited(SkipStore.clear(_skipKey));
                unawaited(_load(skip: 0));
              },
            ),
            if (_t('col_status_blurb').isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Text(
                  _t('col_status_blurb'),
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ),
          ],
          const SizedBox(height: 16),
          if (_rows.isEmpty && _t('empty_campaigns').isNotEmpty)
            Text(_t('empty_campaigns')),
          ..._rows.whereType<Map>().map((raw) {
            final row = Map<String, dynamic>.from(raw);
            final kind = (row['entity_kind'] ?? '').toString();
            final id = (row['entity_id'] ?? '').toString();
            final cup = (row['entity_title'] ?? '').toString();
            final sponsor = (row['sponsor_name'] ?? '').toString();
            final enabled = row['enabled'] == true;
            final status = enabled ? _t('setup_enabled') : _t('filter_off');
            final sep = _t('meta_separator');
            final parts = [cup, sponsor, status]
                .where((part) => part.trim().isNotEmpty)
                .toList();
            final line = sep.isEmpty ? '' : parts.join(sep);
            return Card(
              child: ListTile(
                title: Text(line),
                onTap: kind.isEmpty || id.isEmpty
                    ? null
                    : () => unawaited(_openManage(kind, id, _opsPage)),
                trailing: PopupMenuButton<String>(
                  tooltip: _t('row_actions_label'),
                  enabled: !_actionBusy,
                  onSelected: (value) {
                    if (kind.isEmpty || id.isEmpty || _actionBusy) return;
                    switch (value) {
                      case 'view':
                        unawaited(_openManage(kind, id, 'overview'));
                        break;
                      case 'edit':
                        unawaited(_openManage(kind, id, 'setup'));
                        break;
                      case 'on':
                      case 'off':
                        unawaited(_confirmToggle(kind, id, value == 'on'));
                        break;
                      case 'delete':
                        unawaited(_confirmDelete(kind, id));
                        break;
                    }
                  },
                  itemBuilder: (context) => [
                    if (_t('view_action').isNotEmpty)
                      PopupMenuItem(
                        value: 'view',
                        child: Text(_t('view_action')),
                      ),
                    if (_t('edit_action').isNotEmpty)
                      PopupMenuItem(
                        value: 'edit',
                        child: Text(_t('edit_action')),
                      ),
                    if (enabled && _t('turn_off_action').isNotEmpty)
                      PopupMenuItem(
                        value: 'off',
                        child: Text(
                            _actionBusy && _t('turn_off_pending').isNotEmpty
                                ? _t('turn_off_pending')
                                : _t('turn_off_action')),
                      ),
                    if (!enabled && _t('turn_on_action').isNotEmpty)
                      PopupMenuItem(
                        value: 'on',
                        child: Text(
                            _actionBusy && _t('turn_on_pending').isNotEmpty
                                ? _t('turn_on_pending')
                                : _t('turn_on_action')),
                      ),
                    if (_t('delete_campaign_action').isNotEmpty)
                      PopupMenuItem(
                        value: 'delete',
                        child: Text(
                            _actionBusy && _t('delete_pending').isNotEmpty
                                ? _t('delete_pending')
                                : _t('delete_campaign_action')),
                      ),
                  ],
                ),
              ),
            );
          }),
          if (_meta != null && _meta!.totalPages > 1)
            SkipPaginationBar(
              meta: _meta!,
              onSkip: (skip) => _load(skip: skip),
            ),
        ],
      ),
    );
  }
}
