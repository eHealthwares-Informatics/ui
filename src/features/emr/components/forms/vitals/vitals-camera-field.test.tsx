import { fireEvent, render, screen } from '@test-utils';
import { vi } from 'vitest';
import { DynamicFormFields, validateFormData } from '../../documentation/dynamic-form';

const schema = {
  fields: [
    {
      key: 'heartRate',
      label: 'Heart Rate (bpm)',
      type: 'vitals-camera' as const,
      required: true,
      vitals: { durationSeconds: 15 },
    },
  ],
};

describe('vitals-camera form control', () => {
  it('renders the camera control and accepts manual numeric entry', () => {
    const onChange = vi.fn();
    render(<DynamicFormFields schema={schema} value={{}} onChange={onChange} />);

    expect(screen.getByTestId('vitals-camera-field')).toBeInTheDocument();
    expect(screen.getByTestId('vitals-camera-start')).toBeInTheDocument();
    expect(screen.getByTestId('vitals-camera-input')).toBeInTheDocument();
    expect(screen.getByTestId('vitals-camera-select')).toBeInTheDocument();
    expect(screen.getByTestId('vitals-camera-preview-frame')).toBeInTheDocument();

    fireEvent.change(screen.getByTestId('vitals-camera-input'), {
      target: { value: '72' },
    });
    expect(onChange).toHaveBeenCalledWith({ heartRate: 72 });
  });

  it('validates the camera vitals value like a number field', () => {
    expect(validateFormData(schema, {})).toContain('Heart Rate (bpm) is required');
    expect(validateFormData(schema, { heartRate: 'fast' })).toContain(
      'Heart Rate (bpm) must be a number'
    );
    expect(validateFormData(schema, { heartRate: 72 })).toEqual([]);
  });
});
