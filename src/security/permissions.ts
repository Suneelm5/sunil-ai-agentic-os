export const permissionPolicy = Object.freeze({
  mode: "limited" as const,
  allowedCapabilities: ["reason", "summarize", "draft", "read_project_configuration"] as const,
  deniedCapabilities: [
    "execute_shell", "write_files", "deploy", "change_iam", "manage_billing",
    "transfer_money", "withdraw_funds", "publish_public_content", "delete_data",
    "modify_customer_records", "send_external_messages"
  ] as const,
  requiresHumanApproval: ["deployment", "publishing", "billing", "payments", "identity_and_access", "data_mutation", "external_communication"] as const
});
