import 'dart:convert';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:http/http.dart' as http;

/// Configure API_BASE_URL with the deployed HTTPS backend URL.
/// Never place payout provider secrets in Flutter.
class BankWithdrawalService {
  BankWithdrawalService(this.baseUrl);
  final String baseUrl;

  Future<Map<String, dynamic>> _request(String path, {String method = 'GET', Map<String, dynamic>? body}) async {
    final user = FirebaseAuth.instance.currentUser;
    if (user == null) throw StateError('Please sign in.');
    final token = await user.getIdToken();
    final response = await (method == 'POST'
      ? http.post(Uri.parse('$baseUrl/api/banking$path'), headers: {'Authorization': 'Bearer $token', 'Content-Type': 'application/json'}, body: jsonEncode(body))
      : http.get(Uri.parse('$baseUrl/api/banking$path'), headers: {'Authorization': 'Bearer $token'}));
    final data = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception(data['error'] ?? 'Request failed');
    }
    return data;
  }

  Future<Map<String, dynamic>> addBankAccount({required String holderName, required String bankName, required String ifsc, required String accountLast4, String accountType = 'savings'}) =>
    _request('/bank-accounts', method: 'POST', body: {'holderName': holderName, 'bankName': bankName, 'ifsc': ifsc, 'accountLast4': accountLast4, 'accountType': accountType});

  Future<Map<String, dynamic>> listBankAccounts() => _request('/bank-accounts');
  Future<Map<String, dynamic>> listWithdrawals() => _request('/withdrawals');

  Future<Map<String, dynamic>> requestWithdrawal({required String bankId, required int amountPaise, required String requestId}) =>
    _request('/withdrawals', method: 'POST', body: {'bankId': bankId, 'amountPaise': amountPaise, 'requestId': requestId});
}
