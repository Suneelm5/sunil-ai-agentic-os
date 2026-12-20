# Firebase Bank & Withdrawal Foundation

This is a backend foundation only. It does NOT move money and does NOT verify ownership of a bank account.

## Backend
- Authenticates every banking request with a Firebase ID token (revocation checked).
- Stores only holder name, bank name, IFSC, account type and last four digits; never stores full account number, UPI PIN, OTP or provider secrets.
- New bank accounts are pending verification and cannot be used for withdrawals.
- Withdrawal requests require a verified bank record and a wallet balance in integer paise.
- Reserves balance transactionally and writes an immutable wallet ledger entry.
- Until an approved payout provider is configured, accepted withdrawals remain `awaiting_payout_provider`; no bank transfer is attempted.

## Required environment
`FIREBASE_PROJECT_ID` and Cloud Run service identity / ADC with narrowly scoped Firestore access.
The app needs Firebase Authentication and App Check configured. Do not expose Admin SDK credentials to Flutter.

## Flutter
Copy `flutter/lib/features/banking/bank_withdrawal_service.dart` into the Flutter app and add:
`flutter pub add firebase_auth http`
Configure the HTTPS API base URL from a non-secret build environment value.

## Before production
1. Implement bank ownership verification through an approved provider or bank-supported verification flow.
2. Implement admin-reviewed verification with role checks and audit trail if manual review is used.
3. Complete provider fund-account creation and payout API integration.
4. Verify webhook signatures, provider event IDs, amount, currency, beneficiary and payout state.
5. Add idempotent success/failure reconciliation. On confirmed failure, release reserved funds in a Firestore transaction and write a reversal ledger entry.
6. Add App Check enforcement at API edge, rate limits, monitoring, alerts, retention policy and security tests.
7. Never mark a payout successful based on a client response. Only verified provider webhook/status reconciliation can do so.

## API
- POST /api/banking/bank-accounts
- GET /api/banking/bank-accounts
- POST /api/banking/withdrawals
- GET /api/banking/withdrawals

All routes require `Authorization: Bearer <Firebase ID token>`.
