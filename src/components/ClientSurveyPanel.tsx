import React from 'react';
import {
  InsuranceCode,
  SurveyCalculatorInput,
  ValidationIssue,
} from '../utils/maternityCalculator';
import type { ExampleScenarioPreset } from '../utils/exampleScenarios';
import { SurveyStep1Dates } from './survey/SurveyStep1Dates';
import { SurveyStep2CodeAndBases } from './survey/SurveyStep2CodeAndBases';
import { SurveyStep3VariantAndLeave } from './survey/SurveyStep3VariantAndLeave';

export { SpecialCasesDrawerContent } from './survey/SpecialCasesDrawerContent';
export { LeaveTaxDrawerContent } from './survey/LeaveTaxDrawerContent';

type WizardInputStep = 1 | 2 | 3;

interface ClientSurveyPanelProps {
  step: WizardInputStep;
  input: SurveyCalculatorInput;
  issues: ValidationIssue[];
  warnings: ValidationIssue[];
  hasUnsavedChanges?: boolean;
  onUpdate: (patch: Partial<SurveyCalculatorInput>) => void;
  onQuickBaseChange: (amount: number) => void;
  onCodeChange: (code: InsuranceCode) => void;
  onLoadExample?: (preset: ExampleScenarioPreset) => void;
  onPrevStep: () => void;
  onNextStep: () => void;
  onOpenDrawer: (drawer: 'months' | 'specialCases' | 'leaveTax') => void;
}

export const ClientSurveyPanel: React.FC<ClientSurveyPanelProps> = ({
  step,
  input,
  issues,
  warnings,
  hasUnsavedChanges = false,
  onUpdate,
  onQuickBaseChange,
  onCodeChange,
  onLoadExample,
  onPrevStep,
  onNextStep,
  onOpenDrawer,
}) => {
  const stepIssues = issues.filter((item) => item.step === step);
  const stepWarnings = warnings.filter((item) => item.step === step);

  return (
    <div className="border border-[#E1E6EF] bg-white">
      {step === 1 && (
        <SurveyStep1Dates
          input={input}
          issues={issues}
          stepIssues={stepIssues}
          stepWarnings={stepWarnings}
          hasUnsavedChanges={hasUnsavedChanges}
          onUpdate={onUpdate}
          onLoadExample={onLoadExample}
          onNextStep={onNextStep}
        />
      )}

      {step === 2 && (
        <SurveyStep2CodeAndBases
          input={input}
          issues={issues}
          stepIssues={stepIssues}
          stepWarnings={stepWarnings}
          onUpdate={onUpdate}
          onQuickBaseChange={onQuickBaseChange}
          onCodeChange={onCodeChange}
          onPrevStep={onPrevStep}
          onNextStep={onNextStep}
          onOpenDrawer={onOpenDrawer}
        />
      )}

      {step === 3 && (
        <SurveyStep3VariantAndLeave
          input={input}
          issues={issues}
          stepWarnings={stepWarnings}
          onUpdate={onUpdate}
          onPrevStep={onPrevStep}
          onNextStep={onNextStep}
          onOpenDrawer={onOpenDrawer}
        />
      )}
    </div>
  );
};
