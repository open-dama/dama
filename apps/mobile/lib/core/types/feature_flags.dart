import 'package:dama_mobile/core/cache/query_cache.dart';
import 'package:dama_mobile/graphql/schema_types.dart';

export 'package:dama_mobile/graphql/schema_types.dart' show GFeatureFlags;

/// Feature flags from GraphQL or matchmaking WebSocket (camelCase or snake_case).
class FeatureFlagsWire {
  const FeatureFlagsWire({
    required this.vsAiEnabled,
    required this.otpRequired,
    required this.paidGamesEnabled,
    required this.goLiveEnabled,
    required this.cashRmgEnabled,
    required this.cashPhoneKycRequired,
    required this.cashPhoneOtpRequired,
    required this.cashRmgDisabledCountries,
    required this.hostedEventsEnabled,
    required this.publicEventsEnabled,
    required this.publicEventMatchesRated,
    required this.prizePoolDisplayEnabled,
    required this.prizePoolGuaranteeEnabled,
    required this.freeCupFundedPrizeEnabled,
    required this.cupCampaignEnabled,
    required this.officialSponsorPrizeCommissionEnabled,
    required this.communityHostPrizeCommissionEnabled,
    required this.kycAutoApprove,
    required this.geoPreferDeviceGps,
    required this.aiDepths,
  });

  final bool vsAiEnabled;
  final bool otpRequired;
  final bool paidGamesEnabled;
  final bool goLiveEnabled;
  final bool cashRmgEnabled;
  final bool cashPhoneKycRequired;

  /// Fail closed: OTP required unless explicitly false.
  final bool cashPhoneOtpRequired;
  final List<String> cashRmgDisabledCountries;
  final bool hostedEventsEnabled;
  final bool publicEventsEnabled;
  final bool publicEventMatchesRated;
  final bool prizePoolDisplayEnabled;
  final bool prizePoolGuaranteeEnabled;
  final bool freeCupFundedPrizeEnabled;
  final bool cupCampaignEnabled;
  final bool officialSponsorPrizeCommissionEnabled;
  final bool communityHostPrizeCommissionEnabled;
  final bool kycAutoApprove;

  /// Default ON: device GPS may enrich /geo/locate. When false, skip GPS (IP-only).
  final bool geoPreferDeviceGps;
  final List<int> aiDepths;

  bool get hasPracticeDepths => aiDepths.isNotEmpty;

  /// Cached Prefer device GPS (default ON when cache miss).
  static bool preferDeviceGpsCached() {
    final cached = QueryCache.read<FeatureFlagsWire>(
      CacheKeys.featureFlags,
      allowStale: true,
    );
    return cached?.geoPreferDeviceGps ?? true;
  }

  /// Fail-closed: paid cash requires enable + allowlist + not on disabled list.
  bool cashAllowedForCountry(
    String countryCode, {
    List<String> allowedCountryCodes = const <String>[],
  }) {
    if (!cashRmgEnabled) return false;
    final cc = countryCode.trim().toUpperCase();
    if (cc.isEmpty) return false;
    if (allowedCountryCodes.isEmpty) return false;
    final onAllowlist = allowedCountryCodes.any(
      (c) => c.trim().toUpperCase() == cc,
    );
    if (!onAllowlist) return false;
    return !cashRmgDisabledCountries.any((c) => c.trim().toUpperCase() == cc);
  }

  factory FeatureFlagsWire.fromJson(Map<String, dynamic> json) {
    final rawDepths = json['aiDepths'] as List<dynamic>? ??
        json['ai_depths'] as List<dynamic>? ??
        const [];
    final rawDisabled = json['cashRmgDisabledCountries'] as List<dynamic>? ??
        json['cash_rmg_disabled_countries'] as List<dynamic>? ??
        const [];
    final otpRaw =
        json['cashPhoneOtpRequired'] ?? json['cash_phone_otp_required'];
    final geoGpsRaw =
        json['geoPreferDeviceGps'] ?? json['geo_prefer_device_gps'];
    return FeatureFlagsWire(
      vsAiEnabled: json['vsAiEnabled'] == true || json['vs_ai_enabled'] == true,
      otpRequired: json['otpRequired'] == true || json['otp_required'] == true,
      paidGamesEnabled: json['paidGamesEnabled'] == true ||
          json['paid_games_enabled'] == true,
      goLiveEnabled:
          json['goLiveEnabled'] == true || json['go_live_enabled'] == true,
      cashRmgEnabled:
          json['cashRmgEnabled'] == true || json['cash_rmg_enabled'] == true,
      cashPhoneKycRequired: json['cashPhoneKycRequired'] == true ||
          json['cash_phone_kyc_required'] == true,
      cashPhoneOtpRequired: otpRaw == true,
      cashRmgDisabledCountries: rawDisabled.map((e) => e.toString()).toList(),
      hostedEventsEnabled: json['hostedEventsEnabled'] == true ||
          json['hosted_events_enabled'] == true,
      publicEventsEnabled: json['publicEventsEnabled'] == true ||
          json['public_events_enabled'] == true,
      publicEventMatchesRated: json['publicEventMatchesRated'] == true ||
          json['public_event_matches_rated'] == true,
      prizePoolDisplayEnabled: json['prizePoolDisplayEnabled'] == true ||
          json['prize_pool_display_enabled'] == true,
      prizePoolGuaranteeEnabled: json['prizePoolGuaranteeEnabled'] == true ||
          json['prize_pool_guarantee_enabled'] == true,
      freeCupFundedPrizeEnabled: json['freeCupFundedPrizeEnabled'] == true ||
          json['free_cup_funded_prize_enabled'] == true,
      cupCampaignEnabled: json['cupCampaignEnabled'] == true ||
          json['cup_campaign_enabled'] == true,
      officialSponsorPrizeCommissionEnabled:
          json['officialSponsorPrizeCommissionEnabled'] == true ||
              json['official_sponsor_prize_commission_enabled'] == true,
      communityHostPrizeCommissionEnabled:
          json['communityHostPrizeCommissionEnabled'] == true ||
              json['community_host_prize_commission_enabled'] == true,
      kycAutoApprove:
          json['kycAutoApprove'] == true || json['kyc_auto_approve'] == true,
      // Default ON when omitted (protect jurisdiction).
      geoPreferDeviceGps: geoGpsRaw != false,
      aiDepths: rawDepths.map((e) => (e as num).toInt()).toList(),
    );
  }

  GFeatureFlags toGraphql() => GFeatureFlags(
        vsAiEnabled: vsAiEnabled,
        otpRequired: otpRequired,
        paidGamesEnabled: paidGamesEnabled,
        goLiveEnabled: goLiveEnabled,
        cashRmgEnabled: cashRmgEnabled,
        cashPhoneKycRequired: cashPhoneKycRequired,
        cashPhoneOtpRequired: cashPhoneOtpRequired,
        cashRmgDisabledCountries: cashRmgDisabledCountries,
        hostedEventsEnabled: hostedEventsEnabled,
        publicEventsEnabled: publicEventsEnabled,
        publicEventMatchesRated: publicEventMatchesRated,
        prizePoolDisplayEnabled: prizePoolDisplayEnabled,
        prizePoolGuaranteeEnabled: prizePoolGuaranteeEnabled,
        freeCupFundedPrizeEnabled: freeCupFundedPrizeEnabled,
        cupCampaignEnabled: cupCampaignEnabled,
        officialSponsorPrizeCommissionEnabled:
            officialSponsorPrizeCommissionEnabled,
        communityHostPrizeCommissionEnabled:
            communityHostPrizeCommissionEnabled,
        kycAutoApprove: kycAutoApprove,
        geoPreferDeviceGps: geoPreferDeviceGps,
        aiDepths: aiDepths,
      );
}
