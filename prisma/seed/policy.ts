// Permission definitions
export const PERMISSIONS = [
  { key: "createMatter",          category: "matter",  description: "Create matters",                 descriptionAr: "إنشاء مسائل" },
  { key: "approveMatter",         category: "matter",  description: "Approve matters",                descriptionAr: "اعتماد المسائل" },
  { key: "activateMatter",        category: "matter",  description: "Activate approved matters",      descriptionAr: "تفعيل المسائل المعتمدة" },
  { key: "editApprovedMatter",    category: "matter",  description: "Edit approved matters",          descriptionAr: "تعديل المسائل المعتمدة" },
  { key: "deleteMatter",          category: "matter",  description: "Delete matters",                 descriptionAr: "حذف المسائل" },
  { key: "assignTeamMembers",     category: "matter",  description: "Assign team members",            descriptionAr: "تعيين أعضاء الفريق" },
  { key: "viewFinancialReports",  category: "billing", description: "View financial reports",         descriptionAr: "عرض التقارير المالية" },
  { key: "generateInvoices",      category: "billing", description: "Generate invoices",              descriptionAr: "إنشاء فواتير" },
  { key: "manageBilling",         category: "billing", description: "Manage billing",                 descriptionAr: "إدارة الفوترة" },
  { key: "managePermissions",     category: "system",  description: "Manage permissions",             descriptionAr: "إدارة الصلاحيات" },
  { key: "manageUsers",           category: "system",  description: "Manage users",                   descriptionAr: "إدارة المستخدمين" },
  { key: "systemSettings",        category: "system",  description: "System settings",                descriptionAr: "إعدادات النظام" },
  { key: "addTimeEntry",          category: "time",    description: "Add time entries",               descriptionAr: "إضافة إدخالات الوقت" },
  { key: "viewOwnTimeEntries",    category: "time",    description: "View own time entries",          descriptionAr: "عرض إدخالات الوقت الخاصة" },
  { key: "viewOthersTimeEntries", category: "time",    description: "View others time entries",       descriptionAr: "عرض إدخالات وقت الآخرين" },
  { key: "editOwnTimeEntries",    category: "time",    description: "Edit own time entries",          descriptionAr: "تعديل إدخالات الوقت الخاصة" },
  { key: "editOthersTimeEntries", category: "time",    description: "Edit others time entries",       descriptionAr: "تعديل إدخالات وقت الآخرين" },
  { key: "approveTimeEntries",    category: "time",    description: "Approve time entries",           descriptionAr: "اعتماد إدخالات الوقت" },
  { key: "rejectTimeEntries",     category: "time",    description: "Reject time entries",            descriptionAr: "رفض إدخالات الوقت" },
  { key: "lockBilledEntries",     category: "billing", description: "Lock billed time entries",       descriptionAr: "تأمين إدخالات الوقت المفوترة" },
  { key: "viewBillingRates",      category: "billing", description: "View billing rates",             descriptionAr: "عرض أسعار الفوترة" },
  { key: "modifyBillingRates",    category: "billing", description: "Modify billing rates",           descriptionAr: "تعديل أسعار الفوترة" },
  { key: "viewMatterContent",     category: "matter",  description: "View matter content",            descriptionAr: "عرض محتوى المسائل" },
  { key: "viewClientConfidential",category: "matter",  description: "View confidential client info",  descriptionAr: "عرض معلومات العميل السرية" },
  { key: "viewAuditLog",          category: "system",  description: "View audit log",                 descriptionAr: "عرض سجل التدقيق" },
  { key: "editPermissions",       category: "system",  description: "Edit permissions matrix",        descriptionAr: "تعديل مصفوفة الصلاحيات" },
  { key: "viewOwnReports",        category: "reports", description: "View own time and performance reports",         descriptionAr: "عرض التقارير الشخصية" },
  { key: "viewDepartmentReports", category: "reports", description: "View reports for own department employees",     descriptionAr: "عرض تقارير موظفي القسم" },
  { key: "viewAllReports",        category: "reports", description: "View firm-wide reports across all departments", descriptionAr: "عرض تقارير الشركة الكاملة" },
];

type PermGrant = {
  granted: boolean;
  scope?: string;
  isLocked?: boolean;
  lockedDirection?: string;
};

// Permission matrix per role: key -> PermGrant
export const ROLE_MATRIX: Record<string, Record<string, PermGrant>> = {
  PARTNER: Object.fromEntries(
    PERMISSIONS.map((p) => [p.key, { granted: true, scope: "ALL", isLocked: true, lockedDirection: "ON" }])
  ),

  SYSTEM_ADMIN: {
    createMatter:          { granted: false },
    approveMatter:         { granted: false },
    activateMatter:        { granted: false },
    editApprovedMatter:    { granted: false },
    deleteMatter:          { granted: false },
    assignTeamMembers:     { granted: false },
    viewFinancialReports:  { granted: false, isLocked: true, lockedDirection: "OFF" },
    generateInvoices:      { granted: false },
    manageBilling:         { granted: false, isLocked: true, lockedDirection: "OFF" },
    managePermissions:     { granted: true, scope: "ALL", isLocked: true, lockedDirection: "ON" },
    manageUsers:           { granted: true, scope: "ALL", isLocked: true, lockedDirection: "ON" },
    systemSettings:        { granted: true, scope: "ALL", isLocked: true, lockedDirection: "ON" },
    addTimeEntry:          { granted: false },
    viewOwnTimeEntries:    { granted: false },
    viewOthersTimeEntries: { granted: false },
    editOwnTimeEntries:    { granted: false },
    editOthersTimeEntries: { granted: false },
    approveTimeEntries:    { granted: false },
    rejectTimeEntries:     { granted: false },
    lockBilledEntries:     { granted: false },
    viewBillingRates:      { granted: false },
    modifyBillingRates:    { granted: false },
    viewMatterContent:     { granted: false, isLocked: true, lockedDirection: "OFF" },
    viewClientConfidential:{ granted: false, isLocked: true, lockedDirection: "OFF" },
    viewAuditLog:          { granted: true, scope: "ALL", isLocked: true, lockedDirection: "ON" },
    editPermissions:       { granted: true, scope: "ALL", isLocked: true, lockedDirection: "ON" },
    viewOwnReports:        { granted: false, isLocked: true, lockedDirection: "OFF" },
    viewDepartmentReports: { granted: false, isLocked: true, lockedDirection: "OFF" },
    viewAllReports:        { granted: false, isLocked: true, lockedDirection: "OFF" },
  },

  DEPARTMENT_MANAGER: {
    createMatter:          { granted: true, scope: "OWN_DEPARTMENT" },
    approveMatter:         { granted: true, scope: "OWN_DEPARTMENT" },
    activateMatter:        { granted: true, scope: "OWN_DEPARTMENT" },
    editApprovedMatter:    { granted: true, scope: "OWN_DEPARTMENT" },
    deleteMatter:          { granted: false },
    assignTeamMembers:     { granted: true, scope: "OWN_DEPARTMENT" },
    viewFinancialReports:  { granted: false },
    generateInvoices:      { granted: false },
    manageBilling:         { granted: false },
    managePermissions:     { granted: false },
    manageUsers:           { granted: false },
    systemSettings:        { granted: false },
    addTimeEntry:          { granted: true, scope: "ALL" },
    viewOwnTimeEntries:    { granted: true, scope: "ALL" },
    viewOthersTimeEntries: { granted: true, scope: "OWN_DEPARTMENT" },
    editOwnTimeEntries:    { granted: true, scope: "ALL" },
    editOthersTimeEntries: { granted: true, scope: "OWN_DEPARTMENT" },
    approveTimeEntries:    { granted: true, scope: "OWN_DEPARTMENT" },
    rejectTimeEntries:     { granted: true, scope: "OWN_DEPARTMENT" },
    lockBilledEntries:     { granted: false },
    viewBillingRates:      { granted: true, scope: "OWN_DEPARTMENT" },
    modifyBillingRates:    { granted: false },
    viewMatterContent:     { granted: true, scope: "OWN_DEPARTMENT" },
    viewClientConfidential:{ granted: false },
    viewAuditLog:          { granted: false },
    editPermissions:       { granted: false },
    viewOwnReports:        { granted: true, scope: "OWN" },
    viewDepartmentReports: { granted: true, scope: "OWN_DEPARTMENT" },
    viewAllReports:        { granted: false },
  },

  EMPLOYEE: {
    createMatter:          { granted: true, scope: "ALL" },
    approveMatter:         { granted: false },
    activateMatter:        { granted: false },
    editApprovedMatter:    { granted: false },
    deleteMatter:          { granted: false },
    assignTeamMembers:     { granted: false },
    viewFinancialReports:  { granted: false },
    generateInvoices:      { granted: false },
    manageBilling:         { granted: false },
    managePermissions:     { granted: false },
    manageUsers:           { granted: false },
    systemSettings:        { granted: false },
    addTimeEntry:          { granted: true, scope: "ALL" },
    viewOwnTimeEntries:    { granted: true, scope: "ALL" },
    viewOthersTimeEntries: { granted: false },
    editOwnTimeEntries:    { granted: true, scope: "ALL" },
    editOthersTimeEntries: { granted: false },
    approveTimeEntries:    { granted: false },
    rejectTimeEntries:     { granted: false },
    lockBilledEntries:     { granted: false },
    viewBillingRates:      { granted: false },
    modifyBillingRates:    { granted: false },
    viewMatterContent:     { granted: true, scope: "OWN" },
    viewClientConfidential:{ granted: false },
    viewAuditLog:          { granted: false },
    editPermissions:       { granted: false },
    viewOwnReports:        { granted: true, scope: "OWN" },
    viewDepartmentReports: { granted: false },
    viewAllReports:        { granted: false },
  },

  ADMIN_STAFF: {
    createMatter:          { granted: false },
    approveMatter:         { granted: false },
    activateMatter:        { granted: false },
    editApprovedMatter:    { granted: false },
    deleteMatter:          { granted: false },
    assignTeamMembers:     { granted: false },
    viewFinancialReports:  { granted: false },
    generateInvoices:      { granted: false },
    manageBilling:         { granted: false },
    managePermissions:     { granted: false },
    manageUsers:           { granted: false },
    systemSettings:        { granted: false },
    addTimeEntry:          { granted: true, scope: "PARTIAL" },
    viewOwnTimeEntries:    { granted: true, scope: "ALL" },
    viewOthersTimeEntries: { granted: false },
    editOwnTimeEntries:    { granted: true, scope: "ALL" },
    editOthersTimeEntries: { granted: false },
    approveTimeEntries:    { granted: false },
    rejectTimeEntries:     { granted: false },
    lockBilledEntries:     { granted: false },
    viewBillingRates:      { granted: false },
    modifyBillingRates:    { granted: false },
    viewMatterContent:     { granted: false },
    viewClientConfidential:{ granted: false },
    viewAuditLog:          { granted: false },
    editPermissions:       { granted: false },
    viewOwnReports:        { granted: false },
    viewDepartmentReports: { granted: false },
    viewAllReports:        { granted: false },
  },

  ACCOUNTANT: {
    createMatter:          { granted: false },
    approveMatter:         { granted: false },
    activateMatter:        { granted: false },
    editApprovedMatter:    { granted: false },
    deleteMatter:          { granted: false },
    assignTeamMembers:     { granted: false },
    viewFinancialReports:  { granted: true, scope: "ALL" },
    generateInvoices:      { granted: true, scope: "ALL" },
    manageBilling:         { granted: true, scope: "ALL" },
    managePermissions:     { granted: false },
    manageUsers:           { granted: false },
    systemSettings:        { granted: false },
    addTimeEntry:          { granted: true, scope: "ALL" },
    viewOwnTimeEntries:    { granted: true, scope: "ALL" },
    viewOthersTimeEntries: { granted: true, scope: "PARTIAL" },
    editOwnTimeEntries:    { granted: true, scope: "ALL" },
    editOthersTimeEntries: { granted: false },
    approveTimeEntries:    { granted: false },
    rejectTimeEntries:     { granted: false },
    lockBilledEntries:     { granted: true, scope: "ALL" },
    viewBillingRates:      { granted: true, scope: "ALL" },
    modifyBillingRates:    { granted: true, scope: "ALL" },
    viewMatterContent:     { granted: false },
    viewClientConfidential:{ granted: false },
    viewAuditLog:          { granted: false },
    editPermissions:       { granted: false },
    viewOwnReports:        { granted: true, scope: "OWN" },
    viewDepartmentReports: { granted: false, isLocked: true, lockedDirection: "OFF" },
    viewAllReports:        { granted: false, isLocked: true, lockedDirection: "OFF" },
  },
};

export const ROLES_DEF = [
  { name: "PARTNER",            nameAr: "شريك",               isLocked: true  },
  { name: "SYSTEM_ADMIN",       nameAr: "مسؤول النظام",        isLocked: true  },
  { name: "DEPARTMENT_MANAGER", nameAr: "مدير الإدارة",        isLocked: false },
  { name: "EMPLOYEE",           nameAr: "موظف",                isLocked: false },
  { name: "ADMIN_STAFF",        nameAr: "موظف إداري",          isLocked: false },
  { name: "ACCOUNTANT",         nameAr: "محاسب",               isLocked: false },
];

// v0.8 explicit six-role policy. No legacy ADMIN grants are used.
PERMISSIONS.push(...[{"key":"viewClients","description":"View clients","descriptionAr":"عرض العملاء","category":"access"},{"key":"manageClients","description":"Edit clients","descriptionAr":"تعديل العملاء","category":"access"},{"key":"viewCases","description":"View cases","descriptionAr":"عرض القضايا","category":"access"},{"key":"manageCases","description":"Edit cases","descriptionAr":"تعديل القضايا","category":"access"},{"key":"viewTasks","description":"View tasks","descriptionAr":"عرض المهام","category":"task"},{"key":"createTasks","description":"Create tasks","descriptionAr":"إنشاء المهام","category":"task"},{"key":"editTasks","description":"Propose task changes","descriptionAr":"اقتراح تعديلات المهام","category":"task"},{"key":"deleteTasks","description":"Delete tasks","descriptionAr":"حذف المهام","category":"task"},{"key":"viewFiles","description":"View files","descriptionAr":"عرض الملفات","category":"access"},{"key":"uploadFiles","description":"Upload files","descriptionAr":"رفع الملفات","category":"access"},{"key":"deleteFiles","description":"Delete files","descriptionAr":"حذف الملفات","category":"access"},{"key":"viewNotifications","description":"View own notifications","descriptionAr":"عرض الإشعارات الشخصية","category":"access"},{"key":"viewConflictChecks","description":"View conflict checks","descriptionAr":"عرض فحص التعارض","category":"access"},{"key":"runConflictChecks","description":"Run conflict checks","descriptionAr":"تشغيل فحص التعارض","category":"access"},{"key":"viewDashboard","description":"View scoped dashboard","descriptionAr":"عرض لوحة المعلومات حسب النطاق","category":"access"},{"key":"viewDepartments","description":"View departments","descriptionAr":"عرض الإدارات","category":"access"},{"key":"manageDepartments","description":"Manage departments","descriptionAr":"إدارة الإدارات","category":"access"},{"key":"viewWorkTypes","description":"View work types","descriptionAr":"عرض أنواع العمل","category":"access"},{"key":"manageWorkTypes","description":"Manage work types","descriptionAr":"إدارة أنواع العمل","category":"access"},{"key":"viewAssignableUsers","description":"View active assignees","descriptionAr":"عرض الموظفين المتاحين","category":"access"},{"key":"viewPermissions","description":"View permission matrix","descriptionAr":"عرض مصفوفة الصلاحيات","category":"access"}]);
// v0.10.2 (AN-01, D8): Employee may add and edit own clients and cases. Template only: the reference seed never
// changes an existing unlocked row, so a live database keeps whatever Settings › Permissions holds.
const explicitAccess: Record<string, Record<string,string>> = {"PARTNER":{"viewClients":"ALL","manageClients":"ALL","viewCases":"ALL","manageCases":"ALL","viewTasks":"ALL","createTasks":"ALL","editTasks":"ALL","deleteTasks":"ALL","viewFiles":"ALL","uploadFiles":"ALL","deleteFiles":"ALL","viewNotifications":"ALL","viewConflictChecks":"ALL","runConflictChecks":"ALL","viewDashboard":"ALL","viewDepartments":"ALL","manageDepartments":"ALL","viewWorkTypes":"ALL","manageWorkTypes":"ALL","viewAssignableUsers":"ALL","viewPermissions":"ALL"},"SYSTEM_ADMIN":{"viewTasks":"OWN","createTasks":"ALL","editTasks":"OWN","viewNotifications":"OWN","viewDashboard":"OWN","viewDepartments":"ALL","viewWorkTypes":"ALL","manageWorkTypes":"ALL","viewAssignableUsers":"ALL","viewPermissions":"ALL"},"DEPARTMENT_MANAGER":{"viewClients":"OWN_DEPARTMENT","manageClients":"OWN_DEPARTMENT","viewCases":"OWN_DEPARTMENT","manageCases":"OWN_DEPARTMENT","viewTasks":"OWN_DEPARTMENT","createTasks":"ALL","editTasks":"OWN_DEPARTMENT","viewFiles":"OWN_DEPARTMENT","uploadFiles":"OWN_DEPARTMENT","viewNotifications":"OWN","viewConflictChecks":"OWN_DEPARTMENT","runConflictChecks":"OWN_DEPARTMENT","viewDashboard":"OWN_DEPARTMENT","viewDepartments":"ALL","viewWorkTypes":"ALL","viewAssignableUsers":"OWN_DEPARTMENT"},"EMPLOYEE":{"viewClients":"OWN","manageClients":"OWN","viewCases":"OWN","manageCases":"OWN","viewTasks":"OWN","createTasks":"ALL","editTasks":"OWN","viewFiles":"OWN","uploadFiles":"OWN","viewNotifications":"OWN","viewDashboard":"OWN","viewDepartments":"ALL","viewWorkTypes":"ALL","viewAssignableUsers":"ALL"},"ADMIN_STAFF":{"viewClients":"ALL","viewCases":"ALL","viewTasks":"ALL","createTasks":"ALL","editTasks":"ALL","deleteTasks":"ALL","viewNotifications":"OWN","viewDashboard":"OWN","viewDepartments":"ALL","viewWorkTypes":"ALL","viewAssignableUsers":"ALL"},"ACCOUNTANT":{"viewTasks":"OWN","createTasks":"ALL","editTasks":"OWN","viewNotifications":"OWN","viewDashboard":"OWN","viewDepartments":"ALL","viewWorkTypes":"ALL","viewAssignableUsers":"ALL"}};
for(const role of ROLES_DEF){for(const key of ["viewClients","manageClients","viewCases","manageCases","viewTasks","createTasks","editTasks","deleteTasks","viewFiles","uploadFiles","deleteFiles","viewNotifications","viewConflictChecks","runConflictChecks","viewDashboard","viewDepartments","manageDepartments","viewWorkTypes","manageWorkTypes","viewAssignableUsers","viewPermissions"]){const scope=explicitAccess[role.name][key]; ROLE_MATRIX[role.name][key]={granted:!!scope,scope:scope??"ALL"};}}
ROLE_MATRIX.ADMIN_STAFF.addTimeEntry={granted:true,scope:"OWN"};
// v0.11.0 (AN-15 mapping table C1, D17): keys split from bundled ones. This template gives a NEW database the
// design's conservative defaults (Employee may not close cases or delete work logs). An existing database gets
// a copy of the bundled key's values from migration 20261203000000, so nothing changes there on deploy.
PERMISSIONS.push(
  {key:"createClients",description:"Add clients",descriptionAr:"إضافة العملاء",category:"access"},
  {key:"createCases",description:"Add cases",descriptionAr:"إضافة القضايا",category:"access"},
  {key:"closeCases",description:"Close and reopen cases",descriptionAr:"إغلاق القضايا وإعادة فتحها",category:"access"},
  {key:"deleteOwnTimeEntries",description:"Delete own time entries",descriptionAr:"حذف سجلات عمله",category:"time"},
  {key:"deleteOthersTimeEntries",description:"Delete others time entries",descriptionAr:"حذف سجلات عمل الآخرين",category:"time"},
);
export const SPLIT_KEY_DEFAULTS: Record<string, Record<string, string>> = {
  createClients: { PARTNER: "ALL", DEPARTMENT_MANAGER: "OWN_DEPARTMENT", EMPLOYEE: "OWN" },
  createCases: { PARTNER: "ALL", DEPARTMENT_MANAGER: "OWN_DEPARTMENT", EMPLOYEE: "OWN" },
  closeCases: { PARTNER: "ALL", DEPARTMENT_MANAGER: "OWN_DEPARTMENT" },
  deleteOwnTimeEntries: { PARTNER: "ALL", DEPARTMENT_MANAGER: "ALL" },
  deleteOthersTimeEntries: { PARTNER: "ALL", DEPARTMENT_MANAGER: "OWN_DEPARTMENT" },
};
for (const role of ROLES_DEF) for (const [key, byRole] of Object.entries(SPLIT_KEY_DEFAULTS)) { const scope = byRole[role.name]; ROLE_MATRIX[role.name][key] = { granted: !!scope, scope: scope ?? "ALL" }; }
ROLE_MATRIX.ACCOUNTANT.viewOthersTimeEntries={granted:true,scope:"ALL"};
for(const permission of PERMISSIONS){ROLE_MATRIX.PARTNER[permission.key]={granted:true,scope:"ALL",isLocked:true,lockedDirection:"ON"};const g=ROLE_MATRIX.SYSTEM_ADMIN[permission.key]??{granted:false};ROLE_MATRIX.SYSTEM_ADMIN[permission.key]={...g,isLocked:true,lockedDirection:g.granted?"ON":"OFF"};}
PERMISSIONS.push({key:"approveTasks",description:"Approve tasks and review task changes",descriptionAr:"اعتماد المهام ومراجعة تعديلاتها",category:"task"});
for (const role of ROLES_DEF) {
 // v0.11.0 (D19): approvers are whoever holds approveTasks with scope ALL. Default holders stay Partner and Admin
 // Staff; only the Partner row is locked (so someone can always approve), the others can be changed on the screen.
 const granted = ["PARTNER","ADMIN_STAFF"].includes(role.name);
 const locked = role.name === "PARTNER";
 ROLE_MATRIX[role.name].approveTasks = {granted,scope:"ALL",isLocked:locked,lockedDirection:locked?"ON":undefined};
}
