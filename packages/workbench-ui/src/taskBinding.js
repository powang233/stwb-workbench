import {automationPolicyFingerprint,automationRunCurrent,normalizeAutomationPolicy} from "./automationPolicy.js";
import {trialConfigurationFingerprint,trialGateReady} from "./trialTranslation.js";

export function taskBindingSnapshot(project,trialGate,settings){
  const policy=normalizeAutomationPolicy(project?.automationPolicy);
  return {projectHash:project?.projectHash??null,automationPolicyFingerprint:automationPolicyFingerprint(policy),automationRunFinishedAt:project?.automationRun?.finishedAt??null,trialConfigurationFingerprint:trialConfigurationFingerprint(project,settings),trialApprovedAt:trialGate?.approvedAt??null};
}
export function validateTaskBinding(task,project,trialGate,settings){
  const expected=taskBindingSnapshot(project,trialGate,settings);const issues=[];
  if(task.projectHash!==expected.projectHash)issues.push("PROJECT_CHANGED");
  if(task.automationPolicyFingerprint!==expected.automationPolicyFingerprint)issues.push("POLICY_CHANGED");
  if(task.automationRunFinishedAt!==expected.automationRunFinishedAt||!automationRunCurrent(project,normalizeAutomationPolicy(project?.automationPolicy)))issues.push("AUTOMATION_RUN_CHANGED");
  if(task.trialConfigurationFingerprint!==expected.trialConfigurationFingerprint||task.trialApprovedAt!==expected.trialApprovedAt||!trialGateReady(trialGate,project,settings))issues.push("TRIAL_GATE_CHANGED");
  return {valid:issues.length===0,issues,expected};
}
