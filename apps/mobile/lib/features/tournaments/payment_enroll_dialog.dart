import 'dart:convert';

import 'package:dama_mobile/core/errors/api_user_message.dart';
import 'package:dama_mobile/core/network/api_config.dart';
import 'package:dama_mobile/core/theme/dama_theme.dart';
import 'package:dama_mobile/core/types/prize_pool_lines.dart';
import 'package:dama_mobile/core/types/types.dart';
import 'package:dama_mobile/core/ui/chrome_date_field.dart';
import 'package:dama_mobile/core/util/date_mask.dart';
import 'package:dama_mobile/core/util/sanitize_decimal_input.dart';
import 'package:dama_mobile/features/auth/auth_cubit.dart';
import 'package:dama_mobile/features/auth/auth_providers.dart';
import 'package:dama_mobile/features/auth/sign_in_dialog.dart';
import 'package:dama_mobile/features/compliance/cash_compliance_panel.dart';
import 'package:dama_mobile/features/events/community_player_chrome_soft.dart';
import 'package:dama_mobile/features/events/hosting_organizer_chrome_soft.dart';
import 'package:dama_mobile/features/legal/legal_page.dart';
import 'package:dama_mobile/features/notifications/notification_href_nav.dart';
import 'package:dama_mobile/features/wallet/portal_wallet_focus.dart';
import 'package:dama_mobile/features/wallet/wallet_checkout_resume.dart';
import 'package:dama_mobile/features/wallet/wallet_cubit.dart';
import 'package:dama_mobile/features/wallet/wallet_page.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:http/http.dart' as http;

/// Dialog exit animation budget - match web `DIALOG_CLEAR_MS` (200ms).
const Duration _kDialogHandoffMs = Duration(milliseconds: 200);

void _openTopUpHref(
  NavigatorState navigator, {
  required String token,
  required String href,
}) {
  final raw = withWalletFocusParam(href.trim(), 'topup');
  if (raw.isEmpty) return;
  if (isWalletHrefPath(raw)) {
    final focus = portalWalletFocusFromHref(raw);
    final base = moneyBasePathFromHref(raw);
    navigator.push(
      MaterialPageRoute(
        builder:
            (_) => WalletPage(
              token: token,
              moneyBasePath: base,
              showOrganizerPayoutBlurb: base.isNotEmpty,
              focusPayout: focus.focusPayout,
              focusTopUp: focus.focusTopUp,
              focusPayoutHistoryId: focus.historyId,
            ),
      ),
    );
    return;
  }
  if (!navigator.mounted) return;
  navigateNotificationHref(navigator.context, href: raw, accessToken: token);
}

/// Pop enroll dialog, wait for exit animation, then open wallet top-up.
void _closeThenOpenTopUp(
  BuildContext context, {
  required String token,
  required String href,
}) {
  final navigator = Navigator.of(context);
  navigator.pop();
  Future<void>.delayed(_kDialogHandoffMs, () {
    if (!navigator.mounted) return;
    _openTopUpHref(navigator, token: token, href: href);
  });
}

/// Opens payment/enroll dialog for a tournament (chrome from GET /public/payment-modal-chrome).
/// Returns `true` when enroll succeeded (or already seated) so callers can open cup lobby.
Future<bool> showPaymentEnrollDialog(
  BuildContext context, {
  required RestTournament tournament,
  PrizePoolCardLabels? prizePoolLabels,
}) async {
  final ok = await showDialog<bool>(
    context: context,
    builder:
        (_) => PaymentEnrollDialog(
          tournament: tournament,
          prizePoolLabels: prizePoolLabels,
        ),
  );
  return ok == true;
}

class PaymentEnrollDialog extends StatefulWidget {
  const PaymentEnrollDialog({
    super.key,
    required this.tournament,
    this.prizePoolLabels,
  });

  final RestTournament tournament;
  final PrizePoolCardLabels? prizePoolLabels;

  @override
  State<PaymentEnrollDialog> createState() => _PaymentEnrollDialogState();
}

class _PaymentEnrollDialogState extends State<PaymentEnrollDialog> {
  PaymentModalChrome? _chrome;
  LegalChrome? _legalChrome;
  CashRmgChrome? _cashChrome;
  CashRmgPolicy? _cashPolicy;
  FeatureFlagsWire? _flags;
  bool _cashGateSettled = false;
  String _unavailable = '';
  bool _chromeLoading = true;
  bool _enrolling = false;
  bool _forceAgeGate = false;
  bool _forcePhoneGate = false;
  bool _ageAttempted = false;
  AuthProvidersChrome? _authChrome;
  final _amountCtrl = TextEditingController();
  final _dobCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _loadChrome();
    _loadAuthChrome();
    _loadLegalChrome();
    _loadCashGate();
  }

  Future<void> _loadCashGate() async {
    try {
      final results = await Future.wait([
        http.get(Uri.parse('${ApiConfig.baseUrl}/api/v1/feature-flags')),
        http.get(
          Uri.parse('${ApiConfig.baseUrl}/api/v1/public/cash-rmg-chrome'),
        ),
      ]);
      final flagsRes = results[0];
      final chromeRes = results[1];
      FeatureFlagsWire? flags;
      CashRmgChrome? cashChrome;
      CashRmgPolicy? cashPolicy;
      if (flagsRes.statusCode == 200) {
        final map = jsonDecode(flagsRes.body);
        if (map is Map<String, dynamic>) {
          flags = FeatureFlagsWire.fromJson(map);
        }
      }
      if (chromeRes.statusCode == 200) {
        final map = jsonDecode(chromeRes.body);
        if (map is Map<String, dynamic>) {
          final payload = CashRmgPayload.fromJson(map);
          if (payload != null) {
            cashChrome = payload.chrome;
            cashPolicy = payload.policy;
          } else {
            final chromeMap = map['chrome'];
            if (chromeMap is Map<String, dynamic>) {
              cashChrome = CashRmgChrome.fromJson(chromeMap);
            }
          }
        }
      }
      if (!mounted) return;
      setState(() {
        _flags = flags;
        _cashChrome = cashChrome;
        _cashPolicy = cashPolicy;
        _cashGateSettled = true;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _cashGateSettled = true;
      });
    }
  }

  bool _cashLocked(String countryCode) {
    if (widget.tournament.isFree) return false;
    // Do not lock while flags are still loading (that made the dialog look dormant).
    if (!_cashGateSettled) return false;
    final flags = _flags;
    // Fail closed after settle if flags never arrived or cash is off.
    if (flags == null) return true;
    final cc = countryCode.trim().toUpperCase();
    if (cc.isEmpty) {
      return false; // locate gate keeps Confirm disabled separately
    }
    return !flags.cashAllowedForCountry(
      cc,
      allowedCountryCodes: _cashPolicy?.allowedCountryCodes ?? const <String>[],
    );
  }

  String _cashLockMessage(String countryCode) {
    final chrome = _cashChrome;
    if (chrome == null) return '';
    final flags = _flags;
    final cc = countryCode.trim().toUpperCase();
    if (flags != null &&
        flags.cashRmgEnabled &&
        cc.isNotEmpty &&
        !flags.cashAllowedForCountry(
          cc,
          allowedCountryCodes:
              _cashPolicy?.allowedCountryCodes ?? const <String>[],
        )) {
      return chrome.jurisdictionBlockedError;
    }
    return chrome.cashDisabledError;
  }

  Future<void> _loadLegalChrome() async {
    try {
      final res = await http.get(
        Uri.parse('${ApiConfig.baseUrl}/api/v1/public/legal-chrome'),
      );
      if (res.statusCode >= 300) return;
      final chrome = LegalChrome.fromJson(
        jsonDecode(res.body) as Map<String, dynamic>,
      );
      if (!mounted) return;
      setState(() => _legalChrome = chrome);
    } catch (_) {}
  }

  @override
  void dispose() {
    _amountCtrl.dispose();
    _dobCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadAuthChrome() async {
    final chrome = await fetchAuthProvidersChrome();
    if (!mounted) return;
    setState(() => _authChrome = chrome);
  }

  Future<void> _loadChrome() async {
    try {
      final res = await http.get(
        Uri.parse('${ApiConfig.baseUrl}/api/v1/public/payment-modal-chrome'),
      );
      if (res.statusCode >= 300) {
        if (!mounted) return;
        setState(() {
          _chromeLoading = false;
          _unavailable = '';
        });
        return;
      }
      final map = jsonDecode(res.body) as Map<String, dynamic>;
      final chrome = PaymentModalChrome.fromJson(map);
      if (!mounted) return;
      setState(() {
        _chrome = chrome;
        _unavailable =
            (map['payment_modal_unavailable'] as String?)?.trim() ?? '';
        _chromeLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _chromeLoading = false);
    }
  }

  Future<void> _enroll(
    String token,
    PaymentModalChrome chrome, {
    required String countryCode,
  }) async {
    final cc = countryCode.trim().toUpperCase();
    // Paid enroll requires locate-derived country (server also fail-closes).
    if (!widget.tournament.isFree && cc.isEmpty) {
      return;
    }
    if (!widget.tournament.isFree) {
      final flags = _flags;
      if (flags == null || !flags.cashAllowedForCountry(cc)) {
        final msg = _cashLockMessage(cc);
        if (msg.isNotEmpty && mounted) {
          ScaffoldMessenger.of(
            context,
          ).showSnackBar(SnackBar(content: Text(msg)));
        }
        return;
      }
    }
    setState(() => _enrolling = true);
    try {
      final body = <String, dynamic>{};
      if (cc.isNotEmpty) body['country_code'] = cc;
      final res = await http.post(
        Uri.parse(
          '${ApiConfig.baseUrl}/api/v1/tournaments/${widget.tournament.id}/enroll',
        ),
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
        body: jsonEncode(body),
      );
      if (!mounted) return;
      if (res.statusCode == 409) {
        // Already seated → caller opens cup lobby (web PaymentEnrollModal parity).
        if (!mounted) return;
        Navigator.of(context).pop(true);
        return;
      }
      if (res.statusCode >= 300) {
        final key = apiErrorKeyFromBody(res.body);
        if (key == 'age_required') {
          // Open DOB gate in-dialog; never snack enroll_failed or raw API JSON.
          setState(() {
            _forceAgeGate = true;
            _enrolling = false;
          });
          return;
        }
        if (key == 'phone_kyc') {
          // Open phone KYC in-dialog; never snack phone_kyc JSON / API English.
          setState(() {
            _forcePhoneGate = true;
            _enrolling = false;
          });
          return;
        }
        setState(() => _enrolling = false);
        final msg = cashGateChromeFromBody(
          responseBody: res.body,
          cashChrome: _cashChrome,
          fallback: softCommunityJoinStatusMessage(chrome.enrollFailed),
        );
        final shown = chromeOnlyUserMessage(msg);
        if (shown != null) {
          ScaffoldMessenger.of(
            context,
          ).showSnackBar(SnackBar(content: Text(shown)));
        }
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(softCommunityJoinStatusMessage(chrome.enrollSuccess)),
        ),
      );
      // Paid seat confirmed → caller opens cup lobby (TournamentsPage focusId).
      Navigator.of(context).pop(true);
    } catch (_) {
      if (!mounted) return;
      final shown = chromeOnlyUserMessage(
        softCommunityJoinStatusMessage(chrome.enrollFailed),
      );
      if (shown != null) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(shown)));
      }
      setState(() => _enrolling = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final tokens = damaColorsOf(context);
    final t = widget.tournament;

    if (_chromeLoading) {
      return AlertDialog(
        content: SizedBox(
          height: 96,
          child: Center(child: CircularProgressIndicator(color: tokens.gold)),
        ),
      );
    }

    final chrome = _chrome;
    if (chrome == null) {
      return AlertDialog(
        content: Text(_unavailable, style: TextStyle(color: tokens.danger)),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Icon(Icons.close),
          ),
        ],
      );
    }

    final auth = context.watch<AuthCubit>().state;
    if (!auth.isAuthenticated) {
      final signIn = (_authChrome?.navSignInLabel ?? '').trim();
      return AlertDialog(
        title: Text(softPaymentModalTitle(chrome.title)),
        content:
            signIn.isEmpty
                ? const SizedBox.shrink()
                : TextButton(
                  onPressed: () {
                    showSignInDialog(context);
                  },
                  child: Text(signIn),
                ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: Text(softHostingCancelAction(chrome.cancelAction)),
          ),
        ],
      );
    }

    return BlocProvider(
      create: (_) {
        // Player portal return → /wallet (empty moneyBasePath).
        final cubit = WalletCubit(accessToken: auth.token!);
        WalletPage.unawaitedLoad(cubit);
        return cubit;
      },
      child: WalletCheckoutResumeRefresher(
        child: BlocConsumer<WalletCubit, WalletState>(
          listenWhen:
              (prev, next) =>
                  prev.checkoutMessage != next.checkoutMessage ||
                  prev.error != next.error,
          listener: (context, state) {
            final msg = chromeOnlyUserMessage(
              state.checkoutMessage ?? state.error,
            );
            if (msg == null) return;
            ScaffoldMessenger.of(
              context,
            ).showSnackBar(SnackBar(content: Text(msg)));
          },
          builder: (context, wallet) {
            final feeAmt = t.entryFeeAmount;
            final feeCurrency = t.entryFeeCurrency.trim();
            // Keep whitespace separators (DB often stores a single space).
            final moneySep = chrome.amountCurrencySeparator;
            final metaSep = widget.prizePoolLabels?.metaSeparator ?? '';
            final feeMoney =
                !t.isFree &&
                        feeAmt != null &&
                        feeCurrency.isNotEmpty &&
                        moneySep.isNotEmpty
                    ? '$feeAmt$moneySep$feeCurrency'
                    : '';
            final feeLine =
                t.isFree
                    ? chrome.feeLabel
                    : feeMoney.isNotEmpty
                    ? '${chrome.feeLabel}$metaSep$feeMoney'
                    : chrome.feeLabel;
            final balance = wallet.balance;
            final walletReady = balance != null;
            final balanceCurrency = (wallet.walletCurrency ?? '').trim();
            // Never treat unknown balance as 0 (that made the dialog look dormant).
            final country = wallet.country.trim();
            final resolving =
                !t.isFree &&
                (!_cashGateSettled ||
                    !wallet.cashEligibilityLoaded ||
                    wallet.locating ||
                    (country.isNotEmpty &&
                        (wallet.loading ||
                            !walletReady ||
                            balanceCurrency.isEmpty)));
            final countryMissing =
                !t.isFree && !wallet.locating && country.isEmpty;
            final canAfford =
                t.isFree ||
                (feeAmt != null && balance != null && balance >= feeAmt);
            final isManual = wallet.routeProvider == 'manual_transfer';
            final cashLocked = _cashLocked(wallet.country);
            final cashLockMsg = _cashLockMessage(wallet.country);
            final topUpValid = parsePositiveDecimal(_amountCtrl.text) != null;
            // Honor wallet / force gates even when a free cup redirected here after phone/age.
            final ageBlocked = wallet.ageRequired || _forceAgeGate;
            final phoneBlocked =
                !ageBlocked && (wallet.phoneRequired || _forcePhoneGate);
            final cashChrome = wallet.cashRmgChrome ?? _cashChrome;
            // Field validation only - never use ageRequiredError as dialog blurb (raw API look).
            final ageMsg = (cashChrome?.ageRequiredError ?? '').trim();
            final ageGateBlurb = (cashChrome?.ageGateBlurb ?? '').trim();
            final phoneGateBlurb = (cashChrome?.phoneKycBlurb ?? '').trim();
            final token = (auth.token ?? '').trim();

            String blurb;
            if (ageBlocked) {
              blurb =
                  ageGateBlurb.isNotEmpty
                      ? ageGateBlurb
                      : softCommunityJoinStatusMessage(chrome.blurb);
            } else if (phoneBlocked) {
              blurb =
                  phoneGateBlurb.isNotEmpty
                      ? phoneGateBlurb
                      : softCommunityJoinStatusMessage(chrome.blurb);
            } else if (cashLocked) {
              blurb =
                  cashLockMsg.isNotEmpty
                      ? cashLockMsg
                      : softCommunityJoinStatusMessage(chrome.blurb);
            } else if (resolving) {
              blurb = chrome.balancePending;
            } else if (countryMissing) {
              blurb = chrome.countryRequiredHint;
            } else if (canAfford) {
              blurb = softCommunityJoinStatusMessage(chrome.blurb);
            } else {
              blurb = softCommunityJoinStatusMessage(chrome.insufficientBlurb);
            }

            return AlertDialog(
              title: Text(softPaymentModalTitle(chrome.title)),
              content: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      blurb,
                      style: TextStyle(
                        color:
                            cashLocked || countryMissing
                                ? tokens.danger
                                : tokens.onSurfaceMuted,
                      ),
                    ),
                    if (ageBlocked) ...[
                      const SizedBox(height: 16),
                      if (cashChrome == null)
                        SizedBox(
                          height: 14,
                          child: LinearProgressIndicator(
                            color: tokens.gold,
                            backgroundColor: tokens.border,
                          ),
                        )
                      else ...[
                        Text(
                          cashChrome.ageGateBlurb,
                          style: TextStyle(color: tokens.onSurfaceMuted),
                        ),
                        const SizedBox(height: 12),
                        ChromeDateField(
                          label: cashChrome.ageGateDobLabel,
                          valueText: _dobCtrl.text,
                          hintText:
                              cashChrome.ageGateDobPlaceholder.isNotEmpty
                                  ? cashChrome.ageGateDobPlaceholder
                                  : cashChrome.ageGateDobLabel,
                          enabled: !wallet.loading,
                          errorText:
                              _ageAttempted && _dobCtrl.text.trim().isEmpty
                                  ? (ageMsg.isNotEmpty
                                      ? ageMsg
                                      : cashChrome.ageGateFailed)
                                  : null,
                          firstDate: DateTime(DateTime.now().year - 120),
                          lastDate: DateTime.now(),
                          initialDate:
                              parseFlexibleDate(_dobCtrl.text) ??
                              DateTime(
                                DateTime.now().year - 21,
                                DateTime.now().month,
                                DateTime.now().day,
                              ),
                          onPicked: (picked) {
                            setState(() {
                              _dobCtrl.text = formatUsDate(picked);
                              _ageAttempted = false;
                            });
                          },
                        ),
                        const SizedBox(height: 12),
                        FilledButton(
                          onPressed:
                              wallet.loading
                                  ? null
                                  : () async {
                                    setState(() => _ageAttempted = true);
                                    if (_dobCtrl.text.trim().isEmpty) return;
                                    await context
                                        .read<WalletCubit>()
                                        .submitAgeGate(_dobCtrl.text);
                                    if (!mounted) return;
                                    final live =
                                        context.read<WalletCubit>().state;
                                    if (!live.ageRequired) {
                                      setState(() => _forceAgeGate = false);
                                    }
                                  },
                          child: Text(cashChrome.ageGateSubmitAction),
                        ),
                      ],
                    ],
                    if (phoneBlocked) ...[
                      const SizedBox(height: 16),
                      if (token.isEmpty)
                        Text(
                          (_authChrome?.navSignInLabel ?? '').trim(),
                          style: TextStyle(color: tokens.danger),
                        )
                      else
                        CashCompliancePanel(
                          accessToken: token,
                          onPhoneVerified: () async {
                            await context
                                .read<WalletCubit>()
                                .loadCashEligibility();
                            if (!mounted) return;
                            setState(() => _forcePhoneGate = false);
                          },
                        ),
                    ],
                    if (!ageBlocked && !phoneBlocked) ...[
                      const SizedBox(height: 16),
                      Text(
                        feeLine,
                        style: TextStyle(
                          color: tokens.gold,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      if (widget.prizePoolLabels != null) ...[
                        Builder(
                          builder: (context) {
                            final lines = restTournamentPrizePoolLines(
                              t,
                              widget.prizePoolLabels!,
                            );
                            if (lines.isEmpty) return const SizedBox.shrink();
                            return Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const SizedBox(height: 8),
                                Text(
                                  lines.join(
                                    widget.prizePoolLabels!.metaSeparator,
                                  ),
                                  style: TextStyle(
                                    color: tokens.onSurfaceMuted,
                                    fontSize: 12,
                                  ),
                                ),
                              ],
                            );
                          },
                        ),
                      ],
                      const SizedBox(height: 8),
                      if (resolving)
                        Row(
                          children: [
                            Text(
                              metaSep.isNotEmpty
                                  ? '${chrome.balanceLabel}$metaSep'
                                  : chrome.balanceLabel,
                            ),
                            SizedBox(
                              width: 72,
                              height: 14,
                              child: LinearProgressIndicator(
                                color: tokens.gold,
                                backgroundColor: tokens.border,
                              ),
                            ),
                          ],
                        )
                      else if (countryMissing)
                        Text(
                          '${chrome.balanceLabel}$metaSep${chrome.balancePending}',
                        )
                      else if (walletReady &&
                          balanceCurrency.isNotEmpty &&
                          moneySep.isNotEmpty)
                        Text(
                          '${chrome.balanceLabel}$metaSep$balance$moneySep$balanceCurrency',
                        )
                      else
                        Text(
                          '${chrome.balanceLabel}$metaSep${chrome.balancePending}',
                        ),
                      if (!cashLocked && countryMissing) ...[
                        const SizedBox(height: 16),
                        Text(
                          chrome.countryRequiredHint,
                          style: TextStyle(color: tokens.danger),
                        ),
                        const SizedBox(height: 8),
                        FilledButton(
                          onPressed:
                              chrome.topUpHref.isEmpty
                                  ? null
                                  : () {
                                    _closeThenOpenTopUp(
                                      context,
                                      token: auth.token!,
                                      href: chrome.topUpHref,
                                    );
                                  },
                          child: Text(chrome.topUpAction),
                        ),
                      ],
                      if (!cashLocked &&
                          !resolving &&
                          !countryMissing &&
                          !canAfford) ...[
                        const SizedBox(height: 16),
                        Text(
                          chrome.insufficientTitle,
                          style: TextStyle(
                            color: tokens.gold,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        if (isManual) ...[
                          const SizedBox(height: 8),
                          Text(
                            chrome.methodsBlurb,
                            style: TextStyle(color: tokens.onSurfaceMuted),
                          ),
                          const SizedBox(height: 8),
                          FilledButton(
                            onPressed:
                                chrome.topUpHref.isEmpty
                                    ? null
                                    : () {
                                      _closeThenOpenTopUp(
                                        context,
                                        token: auth.token!,
                                        href: chrome.topUpHref,
                                      );
                                    },
                            child: Text(chrome.topUpAction),
                          ),
                        ] else ...[
                          const SizedBox(height: 8),
                          Text(
                            chrome.methodsTitle,
                            style: const TextStyle(fontWeight: FontWeight.w600),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            chrome.methodsBlurb,
                            style: TextStyle(color: tokens.onSurfaceMuted),
                          ),
                          const SizedBox(height: 8),
                          TextField(
                            controller: _amountCtrl,
                            keyboardType: const TextInputType.numberWithOptions(
                              decimal: true,
                            ),
                            inputFormatters: [
                              FilteringTextInputFormatter.allow(
                                RegExp(r'[\d.]'),
                              ),
                            ],
                            decoration: InputDecoration(
                              labelText: chrome.amountLabel,
                              hintText: chrome.amountPlaceholder,
                              border: const OutlineInputBorder(),
                            ),
                            onChanged: (v) {
                              final s = sanitizeDecimalInput(v);
                              if (s != v) {
                                _amountCtrl.value = TextEditingValue(
                                  text: s,
                                  selection: TextSelection.collapsed(
                                    offset: s.length,
                                  ),
                                );
                              }
                              context.read<WalletCubit>().setAmountText(s);
                              setState(() {});
                            },
                          ),
                          const SizedBox(height: 8),
                          Wrap(
                            spacing: 8,
                            runSpacing: 8,
                            children: [
                              FilledButton(
                                onPressed:
                                    wallet.loading ||
                                            wallet.country.trim().isEmpty ||
                                            !topUpValid
                                        ? null
                                        : () =>
                                            context
                                                .read<WalletCubit>()
                                                .checkout(),
                                child: Text(chrome.checkoutAction),
                              ),
                              OutlinedButton(
                                onPressed:
                                    chrome.topUpHref.isEmpty
                                        ? null
                                        : () {
                                          _closeThenOpenTopUp(
                                            context,
                                            token: auth.token!,
                                            href: chrome.topUpHref,
                                          );
                                        },
                                child: Text(chrome.topUpAction),
                              ),
                            ],
                          ),
                        ],
                      ],
                      if (_legalChrome != null) ...[
                        const SizedBox(height: 16),
                        Wrap(
                          spacing: 8,
                          runSpacing: 4,
                          children: [
                            TextButton(
                              onPressed:
                                  () => openLegalPage(
                                    context,
                                    LegalDocKind.privacy,
                                  ),
                              child: Text(_legalChrome!.privacyNavLabel),
                            ),
                            TextButton(
                              onPressed:
                                  () => openLegalPage(
                                    context,
                                    LegalDocKind.terms,
                                  ),
                              child: Text(_legalChrome!.termsNavLabel),
                            ),
                            TextButton(
                              onPressed:
                                  () => openLegalPage(
                                    context,
                                    LegalDocKind.refunds,
                                  ),
                              child: Text(_legalChrome!.refundsNavLabel),
                            ),
                          ],
                        ),
                      ],
                    ],
                  ],
                ),
              ),
              actions: [
                if (resolving && !cashLocked && !ageBlocked && !phoneBlocked)
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    child: Text(
                      chrome.balancePending,
                      style: TextStyle(
                        color: tokens.onSurfaceMuted,
                        fontSize: 12,
                      ),
                    ),
                  ),
                if (!ageBlocked &&
                    !phoneBlocked &&
                    !cashLocked &&
                    canAfford &&
                    !resolving &&
                    !countryMissing)
                  FilledButton(
                    onPressed:
                        _enrolling ||
                                (!t.isFree && wallet.country.trim().isEmpty)
                            ? null
                            : () => _enroll(
                              auth.token!,
                              chrome,
                              countryCode: wallet.country,
                            ),
                    child: Text(
                      _enrolling ? chrome.confirmPending : chrome.confirmAction,
                    ),
                  ),
                TextButton(
                  onPressed: () => Navigator.of(context).pop(),
                  child: Text(softHostingCancelAction(chrome.cancelAction)),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}
