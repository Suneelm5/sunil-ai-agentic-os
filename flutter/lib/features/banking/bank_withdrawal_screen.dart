import 'dart:math';
import 'package:flutter/material.dart';
import 'bank_withdrawal_service.dart';

String secureRequestUuid() {
  final random = Random.secure();
  final bytes = List<int>.generate(16, (_) => random.nextInt(256));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  final h = bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
  return '${h.substring(0,8)}-${h.substring(8,12)}-${h.substring(12,16)}-${h.substring(16,20)}-${h.substring(20)}';
}

/// Pass your deployed backend URL from app configuration.
/// Example: BankWithdrawalScreen(apiBaseUrl: 'https://your-service.run.app')
class BankWithdrawalScreen extends StatefulWidget {
  const BankWithdrawalScreen({super.key, required this.apiBaseUrl});
  final String apiBaseUrl;

  @override
  State<BankWithdrawalScreen> createState() => _BankWithdrawalScreenState();
}

class _BankWithdrawalScreenState extends State<BankWithdrawalScreen> {
  late final BankWithdrawalService service;
  final holder = TextEditingController();
  final bank = TextEditingController();
  final ifsc = TextEditingController();
  final last4 = TextEditingController();
  final amount = TextEditingController();
  List<Map<String, dynamic>> accounts = [];
  String? selectedBank;
  bool busy = false;
  String status = '';

  @override
  void initState() {
    super.initState();
    service = BankWithdrawalService(widget.apiBaseUrl);
    refresh();
  }

  @override
  void dispose() {
    holder.dispose(); bank.dispose(); ifsc.dispose(); last4.dispose(); amount.dispose();
    super.dispose();
  }

  Future<void> refresh() async {
    try {
      final result = await service.listBankAccounts();
      if (!mounted) return;
      setState(() {
        accounts = (result['bankAccounts'] as List? ?? [])
            .map((e) => Map<String, dynamic>.from(e as Map)).toList();
      });
    } catch (e) {
      if (mounted) setState(() => status = e.toString());
    }
  }

  Future<void> addAccount() async {
    if (holder.text.trim().isEmpty || bank.text.trim().isEmpty ||
        ifsc.text.trim().isEmpty || !RegExp(r'^\d{4}$').hasMatch(last4.text.trim())) {
      setState(() => status = 'Enter holder, bank, valid IFSC and last 4 digits.');
      return;
    }
    setState(() { busy = true; status = ''; });
    try {
      final result = await service.addBankAccount(
        holderName: holder.text, bankName: bank.text,
        ifsc: ifsc.text, accountLast4: last4.text);
      if (!mounted) return;
      setState(() => status = 'Saved: ${result['status']}. Verification is still required.');
      holder.clear(); bank.clear(); ifsc.clear(); last4.clear();
      await refresh();
    } catch (e) {
      if (mounted) setState(() => status = e.toString());
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> submitWithdrawal() async {
    final rupees = double.tryParse(amount.text);
    if (selectedBank == null || rupees == null || !rupees.isFinite || rupees < 100 || rupees > 100000) {
      setState(() => status = 'Choose a verified account and enter ₹100–₹1,00,000.');
      return;
    }
    setState(() { busy = true; status = ''; });
    try {
      final result = await service.requestWithdrawal(
        bankId: selectedBank!,
        amountPaise: (rupees * 100).round(),
        requestId: secureRequestUuid());
      if (!mounted) return;
      setState(() => status = 'Request ${result['id']}: ${result['status']}');
    } catch (e) {
      if (mounted) setState(() => status = e.toString());
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final verified = accounts.where((a) => a['status'] == 'verified').toList();
    return Scaffold(
      appBar: AppBar(title: const Text('Bank Details & Withdrawal')),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Text('Add bank account', style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: 8),
        TextField(controller: holder, decoration: const InputDecoration(labelText: 'Account holder name')),
        TextField(controller: bank, decoration: const InputDecoration(labelText: 'Bank name')),
        TextField(controller: ifsc, textCapitalization: TextCapitalization.characters, decoration: const InputDecoration(labelText: 'IFSC code')),
        TextField(controller: last4, keyboardType: TextInputType.number, maxLength: 4, decoration: const InputDecoration(labelText: 'Last 4 digits only')),
        const SizedBox(height: 8),
        FilledButton(onPressed: busy ? null : addAccount, child: const Text('Submit bank details')),
        const Divider(height: 32),
        Text('Saved bank accounts', style: Theme.of(context).textTheme.titleLarge),
        ...accounts.map((a) => ListTile(
          title: Text('${a['bankName']} •••• ${a['accountLast4']}'),
          subtitle: Text('IFSC: ${a['ifsc']} · Status: ${a['status']}'),
          trailing: a['status'] == 'verified' ? const Icon(Icons.verified, color: Colors.green) : const Icon(Icons.hourglass_top),
        )),
        const Divider(height: 32),
        Text('Withdrawal', style: Theme.of(context).textTheme.titleLarge),
        if (verified.isEmpty)
          const Padding(padding: EdgeInsets.symmetric(vertical: 8), child: Text('Withdrawal is disabled until a bank account is independently verified.')),
        DropdownButtonFormField<String>(
          value: selectedBank,
          decoration: const InputDecoration(labelText: 'Verified bank account'),
          items: verified.map((a) => DropdownMenuItem<String>(
            value: a['id'] as String,
            child: Text('${a['bankName']} •••• ${a['accountLast4']}'))).toList(),
          onChanged: verified.isEmpty ? null : (v) => setState(() => selectedBank = v),
        ),
        TextField(controller: amount, keyboardType: const TextInputType.numberWithOptions(decimal: true), decoration: const InputDecoration(labelText: 'Amount (₹)')),
        const SizedBox(height: 12),
        FilledButton(onPressed: busy || verified.isEmpty ? null : submitWithdrawal, child: Text(busy ? 'Please wait…' : 'Request withdrawal')),
        if (status.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 12), child: Text(status)),
        const SizedBox(height: 12),
        const Text('Bank verification and payout-provider activation are not yet connected. No bank transfer is initiated by this screen.', style: TextStyle(color: Colors.grey)),
      ]),
    );
  }
}
