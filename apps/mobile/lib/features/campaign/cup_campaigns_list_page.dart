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
import 'package:dama_mobile/features/leaderboard/leaderboard_cubit.dart'
    show SkipMeta;
import 'package:dama_mobile/core/ui/chrome_select_sheet.dart';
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
  Timer? _searchDebounce;
  final _search = TextEditingController();
  static const _skipKey = 'host_campaigns';
  bool _painted = false;

  String _t(String key) => ((_chrome?[key] ?? '') as String).trim();

  int get _pageSize => int.tryParse(_t('list_page_size')) ?? 0;

  String get _cacheKey =>
      CacheKeys.cupCampaign(widget.accessToken, 'host-list');

  @override
  void initState() {
    super.initState();
    _skip = SkipStore.read(_skipKey);
    _paintCached();
    _load();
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
    _search.dispose();
    super.dispose();
  }

  Future<void> _load({int? skip}) async {
    final nextSkip = skip ?? _skip;
    // A failed background revalidation keeps the cached rows on screen.
    final silent = skip == null && _painted;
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
          final payload = ClientNavPayload.fromJson(
            jsonDecode(navRes.body) as Map<String, dynamic>,
          );
          for (final link in payload.bottomNav.events) {
            if (link.routeKey.trim() != 'events_redeem') continue;
            final href = (link.href ?? '').trim();
            if (href.isNotEmpty) _redeemHref = href;
            break;
          }
        }
      } catch (_) {}
      final pageSize = _pageSize;
      if (pageSize < 1) {
        if (!mounted || silent) return;
        setState(() {
          _loading = false;
          _error = _t('chrome_unavailable').isNotEmpty
              ? _t('chrome_unavailable')
              : _t('unavailable');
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
          _error = _t('load_failed').isNotEmpty
              ? _t('load_failed')
              : _t('unavailable');
        });
        return;
      }
      final map = jsonDecode(res.body) as Map<String, dynamic>;
      final metaRaw = map['meta'];
      setState(() {
        _skip = nextSkip;
        unawaited(SkipStore.write(_skipKey, nextSkip));
        _loading = false;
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
        _error = _t('load_failed').isNotEmpty
            ? _t('load_failed')
            : _t('unavailable');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const CampaignListPageSkeleton(showStatusFilter: true);
    }
    if (_error.isNotEmpty) {
      return Center(child: Text(_error, textAlign: TextAlign.center));
    }
    if (!_enabled) {
      final msg = _t('campaign_off').isNotEmpty
          ? _t('campaign_off')
          : _t('unavailable');
      return Center(child: Text(msg, textAlign: TextAlign.center));
    }
    final title = _t('campaigns_nav').isNotEmpty
        ? _t('campaigns_nav')
        : _t('host_campaigns_title');
    if (title.isEmpty) {
      final msg = _t('chrome_unavailable').isNotEmpty
          ? _t('chrome_unavailable')
          : _t('unavailable');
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
          if (_t('redeem_nav').isNotEmpty && _redeemHref.isNotEmpty) ...[
            const SizedBox(height: 12),
            Align(
              alignment: Alignment.centerLeft,
              child: OutlinedButton(
                onPressed: () {
                  Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => CupCampaignRedeemPage(
                        accessToken: widget.accessToken,
                        config: widget.config,
                      ),
                    ),
                  );
                },
                child: Text(_t('redeem_nav')),
              ),
            ),
          ],
          if (_t('search_placeholder').isNotEmpty) ...[
            const SizedBox(height: 16),
            TextField(
              controller: _search,
              decoration: InputDecoration(
                hintText: _t('search_placeholder'),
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
          ],
          const SizedBox(height: 16),
          if (_rows.isEmpty && _t('empty_campaigns').isNotEmpty)
            Text(_t('empty_campaigns')),
          ..._rows.whereType<Map>().map((raw) {
            final row = Map<String, dynamic>.from(raw);
            final kind = (row['entity_kind'] ?? '').toString();
            final id = (row['entity_id'] ?? '').toString();
            final cup = (row['entity_title'] ?? id).toString();
            final sponsor = (row['sponsor_name'] ?? '').toString();
            final enabled = row['enabled'] == true;
            final status = enabled ? _t('setup_enabled') : _t('filter_off');
            final sep = _t('meta_separator');
            final parts = [cup, sponsor, status]
                .where((part) => part.trim().isNotEmpty)
                .toList();
            final line = sep.isEmpty
                ? (parts.isEmpty ? '' : parts.first)
                : parts.join(sep);
            return Card(
              child: ListTile(
                title: Text(line),
                subtitle: _t('open_campaign').isEmpty
                    ? null
                    : Text(_t('open_campaign')),
                onTap: kind.isEmpty || id.isEmpty
                    ? null
                    : () {
                        Navigator.of(context).push(
                          MaterialPageRoute<void>(
                            builder: (_) => CupCampaignManagePage(
                              accessToken: widget.accessToken,
                              config: widget.config,
                              entityKind: kind,
                              entityId: id,
                            ),
                          ),
                        );
                      },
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
