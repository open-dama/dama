import 'dart:async';
import 'dart:convert';

import 'package:dama_mobile/core/network/api_config.dart';
import 'package:dama_mobile/core/theme/dama_theme.dart';
import 'package:dama_mobile/core/ui/shimmer_skeletons.dart';
import 'package:dama_mobile/features/auth/auth_cubit.dart';
import 'package:dama_mobile/features/auth/sign_in_dialog.dart';
import 'package:dama_mobile/features/home/player_shell_controller.dart';
import 'package:dama_mobile/features/notifications/notification_inbox_live.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:http/http.dart' as http;

class HostDoorPage extends StatefulWidget {
  const HostDoorPage({
    super.key,
    required this.doorToken,
    this.accessToken = '',
  });

  final String doorToken;
  final String accessToken;

  @override
  State<HostDoorPage> createState() => _HostDoorPageState();
}

class _HostDoorPageState extends State<HostDoorPage> {
  Map<String, dynamic>? _data;
  Map<String, dynamic>? _chrome;
  bool _loading = true;
  bool _invalid = false;
  late String _accessToken;
  StreamSubscription<void>? _live;

  @override
  void initState() {
    super.initState();
    _accessToken = widget.accessToken;
    _load();
    _live = NotificationInboxLive.changes.listen((_) {
      if (mounted) unawaited(_load(silent: _data != null));
    });
  }

  @override
  void dispose() {
    unawaited(_live?.cancel());
    super.dispose();
  }

  bool _routeCovered = false;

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
      unawaited(_load(silent: _data != null));
    }
  }

  String _t(String key) {
    final fromDoor = ((_data?['chrome'] as Map?)?[key] ?? '').toString().trim();
    if (fromDoor.isNotEmpty) return fromDoor;
    return (_chrome?[key] ?? '').toString().trim();
  }

  Future<void> _loadChrome() async {
    try {
      final res = await http.get(
        Uri.parse('${ApiConfig.defaults.restUrl}/public/cup-campaign-chrome'),
      );
      if (res.statusCode < 300) {
        _chrome = jsonDecode(res.body) as Map<String, dynamic>;
      }
    } catch (_) {}
  }

  Future<void> _load({bool silent = false}) async {
    final token = widget.doorToken.trim();
    await _loadChrome();
    if (token.isEmpty) {
      if (mounted && !silent) {
        setState(() {
          _loading = false;
          _invalid = true;
        });
      }
      return;
    }
    try {
      final headers = <String, String>{};
      if (_accessToken.trim().isNotEmpty) {
        headers['Authorization'] = 'Bearer ${_accessToken.trim()}';
      }
      final res = await http.get(
        Uri.parse(
            '${ApiConfig.defaults.restUrl}/host-doors/${Uri.encodeComponent(token)}'),
        headers: headers,
      );
      if (!mounted) return;
      if (res.statusCode >= 300) {
        if (silent) return;
        setState(() {
          _loading = false;
          _invalid = true;
          _data = null;
        });
        return;
      }
      final map = jsonDecode(res.body) as Map<String, dynamic>;
      setState(() {
        _data = map;
        _invalid = false;
        _loading = false;
      });
      final cups = (map['cups'] as List?) ?? const [];
      if (!silent &&
          map['result'] == 'one' &&
          cups.isNotEmpty &&
          cups.first is Map) {
        _openCup(Map<String, dynamic>.from(cups.first as Map));
      }
    } catch (_) {
      if (mounted && !silent) {
        setState(() {
          _loading = false;
          _invalid = true;
        });
      }
    }
  }

  void _openCup(Map<String, dynamic> cup) {
    final kind = (cup['entity_kind'] ?? '').toString();
    final id = (cup['entity_id'] ?? '').toString();
    final code = (cup['join_code'] ?? '').toString();
    if (kind == 'event') {
      PlayerShellController.instance.openTournaments(
        source: 'community',
        focusId: id.isNotEmpty ? id : null,
        joinCode: code.isNotEmpty ? code : null,
      );
    } else {
      PlayerShellController.instance.openTournaments(
        source: 'official',
        focusId: id.isNotEmpty ? id : null,
      );
    }
    if (mounted) Navigator.of(context).popUntil((route) => route.isFirst);
  }

  @override
  Widget build(BuildContext context) {
    final tokens = damaColorsOf(context);
    if (_loading) {
      return const Scaffold(body: HostDoorPageSkeleton());
    }
    final cups = ((_data?['cups'] as List?) ?? const [])
        .whereType<Map>()
        .map((row) => Map<String, dynamic>.from(row))
        .toList();
    final official = (_data?['owner_kind'] ?? '') == 'official';
    final title =
        official ? _t('door_official_scan_title') : _t('door_scan_title');
    return Scaffold(
      appBar: AppBar(title: Text(title)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (_accessToken.trim().isEmpty && _t('door_sign_in').isNotEmpty)
            TextButton(
              onPressed: () async {
                await showSignInDialog(context);
                if (!mounted) return;
                final next =
                    context.read<AuthCubit>().state.token?.trim() ?? '';
                if (next.isEmpty) return;
                setState(() {
                  _accessToken = next;
                });
                await _load(silent: _data != null);
              },
              child: Text(_t('door_sign_in')),
            ),
          if ((_data?['result'] ?? '') == 'none') ...[
            if (_t('door_none').isNotEmpty)
              Text(_t('door_none'),
                  style: const TextStyle(fontWeight: FontWeight.w600)),
            if (_t('door_none_blurb').isNotEmpty)
              Text(_t('door_none_blurb'),
                  style: TextStyle(color: tokens.onSurfaceMuted)),
          ],
          if (cups.isNotEmpty && _t('door_list_title').isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Text(_t('door_list_title'),
                  style: const TextStyle(fontWeight: FontWeight.w600)),
            ),
          ...cups.map((cup) {
            final vis = (cup['visibility'] ?? '').toString().toLowerCase();
            final badge = vis.contains('private')
                ? _t('door_private_badge')
                : _t('door_public_badge');
            return ListTile(
              title: Text((cup['title'] ?? '').toString()),
              subtitle: badge.isEmpty ? null : Text(badge),
              trailing: _t('door_open_cup').isEmpty
                  ? null
                  : TextButton(
                      onPressed: () => _openCup(cup),
                      child: Text(_t('door_open_cup')),
                    ),
            );
          }),
          if (_invalid && _t('door_invalid').isNotEmpty)
            Text(_t('door_invalid'), style: TextStyle(color: tokens.danger)),
        ],
      ),
    );
  }
}
