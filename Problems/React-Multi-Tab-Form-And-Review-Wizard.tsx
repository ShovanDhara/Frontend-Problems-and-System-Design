// React Multi-Tab Form and Review Wizard — (Zepto/Flipkart/Stripe) Config-driven multi-step form, staged validation, error focus, localStorage draft

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';

/**
 * Field configuration for form generation.
 */
interface FieldConfig {
  name: string;
  label: string;
  type: 'text' | 'email' | 'password' | 'number' | 'select' | 'textarea' | 'checkbox';
  placeholder?: string;
  options?: Array<{ value: string; label: string }>;
  required?: boolean;
  validation?: (value: unknown) => string | null;
}

/**
 * Step configuration.
 */
interface StepConfig {
  id: string;
  title: string;
  description?: string;
  fields: FieldConfig[];
}

/**
 * Form data type.
 */
type FormData = Record<string, unknown>;

/**
 * Form errors type.
 */
type FormErrors = Record<string, string>;

/**
 * Props for the FormWizard component.
 */
interface FormWizardProps {
  /** Configuration for form steps */
  steps: StepConfig[];
  /** Callback when form is submitted */
  onSubmit: (data: FormData) => Promise<void>;
  /** Storage key for draft persistence */
  storageKey?: string;
}

/**
 * Validates email format.
 */
function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Multi-step form wizard component.
 * 
 * Features:
 * - Config-driven form generation
 * - Multi-step/tab navigation
 * - Staged validation (validates current step before proceeding)
 * - Error focus with accessible live region
 * - localStorage draft persistence
 * - Review step showing all data before submission
 */
export function FormWizard({
  steps,
  onSubmit,
  storageKey = 'form-wizard-draft'
}: FormWizardProps) {
  // Form state
  const [formData, setFormData] = useState<FormData>(() => {
    // Load from localStorage if available
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(storageKey);
        return stored ? JSON.parse(stored) : {};
      } catch {
        return {};
      }
    }
    return {};
  });
  
  const [errors, setErrors] = useState<FormErrors>({});
  const [currentStep, setCurrentStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  
  // Ref for error focus
  const errorRef = useRef<HTMLDivElement>(null);
  const firstErrorFieldRef = useRef<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null>(null);
  
  // All steps including review
  const allSteps = useMemo(() => [
    ...steps,
    { id: 'review', title: 'Review', description: 'Review your information before submitting', fields: [] }
  ], [steps]);
  
  const isReviewStep = currentStep === allSteps.length - 1;
  const currentStepConfig = allSteps[currentStep];

  // Persist to localStorage on change
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(storageKey, JSON.stringify(formData));
    }
  }, [formData, storageKey]);

  /**
   * Updates a field value.
   */
  const handleFieldChange = useCallback((name: string, value: unknown) => {
    setFormData(prev => ({ ...prev, [name]: value }));
    // Clear error when field is modified
    setErrors(prev => {
      const { [name]: _, ...rest } = prev;
      return rest;
    });
  }, []);

  /**
   * Validates a single field.
   */
  const validateField = useCallback((field: FieldConfig, value: unknown): string | null => {
    // Required check
    if (field.required && (value === undefined || value === null || value === '')) {
      return `${field.label} is required`;
    }
    
    // Type-specific validation
    if (value && field.type === 'email' && !validateEmail(String(value))) {
      return 'Please enter a valid email address';
    }
    
    // Custom validation
    if (field.validation) {
      return field.validation(value);
    }
    
    return null;
  }, []);

  /**
   * Validates all fields in the current step.
   */
  const validateCurrentStep = useCallback((): boolean => {
    const stepConfig = steps[currentStep];
    if (!stepConfig) return true;
    
    const newErrors: FormErrors = {};
    let firstErrorField: string | null = null;
    
    for (const field of stepConfig.fields) {
      const error = validateField(field, formData[field.name]);
      if (error) {
        newErrors[field.name] = error;
        if (!firstErrorField) {
          firstErrorField = field.name;
        }
      }
    }
    
    setErrors(newErrors);
    
    // Focus first error field
    if (firstErrorField) {
      setTimeout(() => {
        const element = document.querySelector(`[name="${firstErrorField}"]`) as HTMLElement;
        element?.focus();
      }, 100);
    }
    
    return Object.keys(newErrors).length === 0;
  }, [currentStep, formData, steps, validateField]);

  /**
   * Navigates to the next step.
   */
  const handleNext = useCallback(() => {
    if (!validateCurrentStep()) {
      return;
    }
    
    if (currentStep < allSteps.length - 1) {
      setCurrentStep(prev => prev + 1);
    }
  }, [currentStep, allSteps.length, validateCurrentStep]);

  /**
   * Navigates to the previous step.
   */
  const handlePrevious = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
      setErrors({});
    }
  }, [currentStep]);

  /**
   * Navigates to a specific step.
   */
  const goToStep = useCallback((stepIndex: number) => {
    // Only allow going to previous steps or current step
    if (stepIndex <= currentStep) {
      setCurrentStep(stepIndex);
      setErrors({});
    }
  }, [currentStep]);

  /**
   * Submits the form.
   */
  const handleSubmit = useCallback(async () => {
    setIsSubmitting(true);
    setSubmitError(null);
    
    try {
      await onSubmit(formData);
      // Clear draft on successful submission
      localStorage.removeItem(storageKey);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setIsSubmitting(false);
    }
  }, [formData, onSubmit, storageKey]);

  /**
   * Clears the draft and resets the form.
   */
  const clearDraft = useCallback(() => {
    localStorage.removeItem(storageKey);
    setFormData({});
    setErrors({});
    setCurrentStep(0);
  }, [storageKey]);

  /**
   * Renders a form field.
   */
  const renderField = (field: FieldConfig) => {
    const value = formData[field.name] ?? '';
    const error = errors[field.name];
    const id = `field-${field.name}`;
    const errorId = `${id}-error`;
    
    const commonProps = {
      id,
      name: field.name,
      'aria-invalid': !!error,
      'aria-describedby': error ? errorId : undefined,
      style: {
        width: '100%',
        padding: '10px 12px',
        fontSize: '14px',
        border: `1px solid ${error ? '#dc3545' : '#ccc'}`,
        borderRadius: '4px',
        outline: 'none'
      } as React.CSSProperties
    };

    let input: React.ReactNode;
    
    switch (field.type) {
      case 'select':
        input = (
          <select
            {...commonProps}
            value={String(value)}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
          >
            <option value="">Select...</option>
            {field.options?.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        );
        break;
        
      case 'textarea':
        input = (
          <textarea
            {...commonProps}
            value={String(value)}
            placeholder={field.placeholder}
            rows={4}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
          />
        );
        break;
        
      case 'checkbox':
        input = (
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <input
              type="checkbox"
              name={field.name}
              checked={!!value}
              onChange={(e) => handleFieldChange(field.name, e.target.checked)}
            />
            <span>{field.label}</span>
          </label>
        ) as React.ReactNode;
        break;
        
      default:
        input = (
          <input
            {...commonProps}
            type={field.type}
            value={String(value)}
            placeholder={field.placeholder}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
          />
        );
    }

    return (
      <div key={field.name} style={{ marginBottom: '16px' }}>
        {field.type !== 'checkbox' && (
          <label
            htmlFor={id}
            style={{
              display: 'block',
              marginBottom: '6px',
              fontSize: '14px',
              fontWeight: 500,
              color: '#333'
            }}
          >
            {field.label}
            {field.required && <span style={{ color: '#dc3545' }}> *</span>}
          </label>
        )}
        {input}
        {error && (
          <div
            id={errorId}
            role="alert"
            style={{
              marginTop: '4px',
              fontSize: '13px',
              color: '#dc3545'
            }}
          >
            {error}
          </div>
        )}
      </div>
    );
  };

  /**
   * Renders the review step.
   */
  const renderReview = () => (
    <div>
      {steps.map((step, index) => (
        <div key={step.id} style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', color: '#333' }}>{step.title}</h3>
            <button
              onClick={() => goToStep(index)}
              style={{
                background: 'none',
                border: 'none',
                color: '#007bff',
                cursor: 'pointer',
                fontSize: '14px'
              }}
            >
              Edit
            </button>
          </div>
          <div style={{ backgroundColor: '#f5f5f5', padding: '12px', borderRadius: '4px' }}>
            {step.fields.map(field => (
              <div key={field.name} style={{ marginBottom: '8px' }}>
                <span style={{ color: '#666', fontSize: '13px' }}>{field.label}: </span>
                <span style={{ fontWeight: 500 }}>
                  {field.type === 'checkbox'
                    ? (formData[field.name] ? 'Yes' : 'No')
                    : (String(formData[field.name] ?? '—'))}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto' }}>
      {/* Progress indicator */}
      <div style={{ display: 'flex', marginBottom: '32px' }}>
        {allSteps.map((step, index) => (
          <div
            key={step.id}
            style={{
              flex: 1,
              textAlign: 'center',
              cursor: index <= currentStep ? 'pointer' : 'not-allowed',
              opacity: index <= currentStep ? 1 : 0.5
            }}
            onClick={() => goToStep(index)}
          >
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                backgroundColor: index < currentStep ? '#28a745' : index === currentStep ? '#007bff' : '#e0e0e0',
                color: 'white',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 8px',
                fontSize: '14px',
                fontWeight: 'bold'
              }}
            >
              {index < currentStep ? '✓' : index + 1}
            </div>
            <div style={{ fontSize: '12px', color: index === currentStep ? '#007bff' : '#666' }}>
              {step.title}
            </div>
          </div>
        ))}
      </div>

      {/* Step content */}
      <div style={{ padding: '24px', border: '1px solid #e0e0e0', borderRadius: '8px', backgroundColor: 'white' }}>
        <h2 style={{ margin: '0 0 8px 0', fontSize: '20px' }}>{currentStepConfig.title}</h2>
        {currentStepConfig.description && (
          <p style={{ margin: '0 0 24px 0', color: '#666', fontSize: '14px' }}>
            {currentStepConfig.description}
          </p>
        )}

        {/* Error summary with live region */}
        {Object.keys(errors).length > 0 && (
          <div
            ref={errorRef}
            role="alert"
            aria-live="polite"
            style={{
              padding: '12px',
              backgroundColor: '#ffebee',
              borderRadius: '4px',
              marginBottom: '16px',
              color: '#c62828',
              fontSize: '14px'
            }}
          >
            Please fix the errors below before continuing.
          </div>
        )}

        {/* Form fields or review */}
        {isReviewStep ? renderReview() : currentStepConfig.fields.map(renderField)}

        {/* Submit error */}
        {submitError && (
          <div
            role="alert"
            style={{
              padding: '12px',
              backgroundColor: '#ffebee',
              borderRadius: '4px',
              marginTop: '16px',
              color: '#c62828',
              fontSize: '14px'
            }}
          >
            {submitError}
          </div>
        )}

        {/* Navigation buttons */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '24px' }}>
          <button
            onClick={handlePrevious}
            disabled={currentStep === 0}
            style={{
              padding: '10px 24px',
              backgroundColor: currentStep === 0 ? '#ccc' : '#f0f0f0',
              border: 'none',
              borderRadius: '4px',
              cursor: currentStep === 0 ? 'not-allowed' : 'pointer',
              fontSize: '14px'
            }}
          >
            Previous
          </button>
          
          {isReviewStep ? (
            <button
              onClick={handleSubmit}
              disabled={isSubmitting}
              style={{
                padding: '10px 24px',
                backgroundColor: isSubmitting ? '#ccc' : '#28a745',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: isSubmitting ? 'not-allowed' : 'pointer',
                fontSize: '14px'
              }}
            >
              {isSubmitting ? 'Submitting...' : 'Submit'}
            </button>
          ) : (
            <button
              onClick={handleNext}
              style={{
                padding: '10px 24px',
                backgroundColor: '#007bff',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '14px'
              }}
            >
              Next
            </button>
          )}
        </div>
      </div>

      {/* Clear draft button */}
      <div style={{ marginTop: '16px', textAlign: 'center' }}>
        <button
          onClick={clearDraft}
          style={{
            background: 'none',
            border: 'none',
            color: '#666',
            cursor: 'pointer',
            fontSize: '13px',
            textDecoration: 'underline'
          }}
        >
          Clear saved draft
        </button>
      </div>
    </div>
  );
}

/**
 * Demo component.
 */
export function FormWizardDemo() {
  const steps: StepConfig[] = [
    {
      id: 'personal',
      title: 'Personal Info',
      description: 'Enter your basic information',
      fields: [
        { name: 'firstName', label: 'First Name', type: 'text', required: true },
        { name: 'lastName', label: 'Last Name', type: 'text', required: true },
        { name: 'email', label: 'Email', type: 'email', required: true }
      ]
    },
    {
      id: 'address',
      title: 'Address',
      description: 'Enter your shipping address',
      fields: [
        { name: 'street', label: 'Street Address', type: 'text', required: true },
        { name: 'city', label: 'City', type: 'text', required: true },
        { name: 'country', label: 'Country', type: 'select', required: true, options: [
          { value: 'us', label: 'United States' },
          { value: 'uk', label: 'United Kingdom' },
          { value: 'ca', label: 'Canada' }
        ]}
      ]
    },
    {
      id: 'preferences',
      title: 'Preferences',
      fields: [
        { name: 'newsletter', label: 'Subscribe to newsletter', type: 'checkbox' },
        { name: 'comments', label: 'Additional Comments', type: 'textarea' }
      ]
    }
  ];

  const handleSubmit = async (data: FormData) => {
    console.log('Form submitted:', data);
    await new Promise(resolve => setTimeout(resolve, 1000));
    alert('Form submitted successfully!');
  };

  return (
    <div style={{ padding: '20px', backgroundColor: '#f5f5f5', minHeight: '100vh', fontFamily: 'system-ui' }}>
      <h1 style={{ textAlign: 'center', marginBottom: '32px' }}>Multi-Step Form Wizard</h1>
      <FormWizard steps={steps} onSubmit={handleSubmit} />
    </div>
  );
}

export default FormWizard;
