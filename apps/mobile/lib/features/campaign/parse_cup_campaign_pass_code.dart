import 'dart:convert';

/// Normalize a scanned or typed cup campaign pass payload into the stored code.
String? parseCupCampaignPassCode(String raw) {
  final trimmed = raw.trim();
  if (trimmed.isEmpty) return null;

  final fromJson = _extractFromJson(trimmed);
  if (fromJson != null) return fromJson;

  final fromUrl = _extractFromUrl(trimmed);
  if (fromUrl != null) return fromUrl;

  return _normalizePassCode(trimmed);
}

String? _normalizePassCode(String value) {
  var cleaned = value.trim();
  if (cleaned.isEmpty) return null;
  try {
    cleaned = Uri.decodeComponent(cleaned).trim();
  } catch (_) {
    cleaned = value.trim();
  }
  cleaned = cleaned.replaceAll(RegExp(r'\s+'), '').toUpperCase();
  return cleaned.isEmpty ? null : cleaned;
}

String? _extractFromJson(String raw) {
  if (!raw.startsWith('{')) return null;
  try {
    final parsed = jsonDecode(raw);
    if (parsed is Map && parsed['code'] is String) {
      return _normalizePassCode(parsed['code'] as String);
    }
  } catch (_) {
    return null;
  }
  return null;
}

String? _extractFromUrl(String raw) {
  final candidate = raw.contains('://')
      ? raw
      : raw.startsWith('/')
          ? 'https://scan.local$raw'
          : '';
  if (candidate.isEmpty) return null;
  final uri = Uri.tryParse(candidate);
  if (uri == null) return null;
  final queryCode = uri.queryParameters['code'];
  if (queryCode != null && queryCode.trim().isNotEmpty) {
    return _normalizePassCode(queryCode);
  }
  final segments = uri.pathSegments.where((s) => s.trim().isNotEmpty).toList();
  if (segments.isEmpty) return null;
  final last = segments.last;
  if (last.toLowerCase() != 'qr.png') {
    return _normalizePassCode(last);
  }
  if (segments.length >= 2) {
    return _normalizePassCode(segments[segments.length - 2]);
  }
  return null;
}
