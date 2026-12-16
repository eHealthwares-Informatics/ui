import { buildNotificationTemplatesConfig } from './schema';

const ROW = {
  id: 'tpl-1',
  organizationId: null,
  code: 'order_confirmation',
  name: 'Order confirmation',
  description: null,
  enabled: true,
  bodies: {
    whatsapp: { body: 'Hi {{customer.name}}' },
    whatsapp_template: {
      name: 'order_confirmation',
      language: 'en',
      body: 'Hi {{customer.name}}',
      components: [],
    },
    sms: { body: 'Hi {{customer.name}}' },
    email: { subject: 'Order', body: 'Hi' },
  },
};

describe('notification template submit payloads', () => {
  const config = buildNotificationTemplatesConfig({ organizationId: null });

  it('sends only changed meta fields and preserves the global scope', () => {
    const payload = config.buildUpdatePayload?.({ name: 'Order confirmed' }, ROW) as Record<
      string,
      unknown
    >;

    expect(payload).toEqual({
      organizationId: null,
      name: 'Order confirmed',
    });
  });

  it('rebuilds the full bodies object when a channel body changes', () => {
    const payload = config.buildUpdatePayload?.(
      { whatsappBody: 'Hello {{customer.name}}' },
      ROW
    ) as Record<string, any>;

    expect(payload.organizationId).toBeNull();
    expect(payload.name).toBeUndefined();
    expect(payload.bodies.whatsapp).toEqual({ body: 'Hello {{customer.name}}' });
    expect(payload.bodies.sms).toEqual({ body: 'Hi {{customer.name}}' });
  });

  it('creates a template with every channel body', () => {
    const payload = config.buildCreatePayload?.({
      organizationId: null,
      code: 'new_code',
      name: 'New template',
      description: '',
      enabled: true,
      whatsappBody: 'WA',
      whatsappTemplateName: 'tpl',
      whatsappTemplateLanguage: 'en',
      whatsappTemplateBody: 'WA template',
      components: [],
      smsBody: 'SMS',
      emailSubject: 'Subject',
      emailBody: 'Email',
    }) as Record<string, any>;

    expect(payload).toMatchObject({
      organizationId: null,
      code: 'new_code',
      name: 'New template',
      description: null,
      enabled: true,
    });
    expect(payload.bodies).toMatchObject({
      whatsapp: { body: 'WA' },
      sms: { body: 'SMS' },
      email: { subject: 'Subject', body: 'Email' },
    });
  });

  it('persists the named parameter format, parameter names and samples', () => {
    const payload = config.buildCreatePayload?.({
      organizationId: null,
      code: 'named_code',
      name: 'Named template',
      description: '',
      enabled: true,
      whatsappBody: 'WA',
      whatsappTemplateName: 'order_confirmation',
      whatsappTemplateLanguage: 'en_US',
      whatsappTemplateBody: 'Hi {{customer_name}}',
      parameterFormat: 'named',
      components: [
        {
          type: 'body',
          parameters: [
            {
              source: 'attribute',
              key: 'customer.name',
              parameterName: 'customer_name',
              sampleOrFallback: 'Customer',
            },
          ],
        },
      ],
      smsBody: 'SMS',
      emailSubject: 'Subject',
      emailBody: 'Email',
    }) as Record<string, any>;

    expect(payload.bodies.whatsapp_template).toMatchObject({
      name: 'order_confirmation',
      parameterFormat: 'named',
      components: [
        {
          type: 'body',
          parameters: [
            {
              key: 'customer.name',
              parameterName: 'customer_name',
              sampleOrFallback: 'Customer',
            },
          ],
        },
      ],
    });
  });

  it('persists the WhatsApp consent-template flag on create and update', () => {
    const create = config.buildCreatePayload?.({
      organizationId: null,
      code: 'consent',
      name: 'Consent',
      description: '',
      enabled: true,
      whatsappBody: 'WA',
      whatsappTemplateName: 'consent_tpl',
      whatsappTemplateLanguage: 'en',
      whatsappTemplateBody: 'Hi',
      sendConsentTemplate: true,
      components: [],
      smsBody: 'SMS',
      emailSubject: 'S',
      emailBody: 'E',
    }) as Record<string, any>;
    expect(create.sendConsentTemplate).toBe(true);
    // The flag is a top-level template field, not part of bodies.
    expect(create.bodies.sendConsentTemplate).toBeUndefined();

    const update = config.buildUpdatePayload?.({ sendConsentTemplate: true }, ROW) as Record<
      string,
      any
    >;
    expect(update).toEqual({ organizationId: null, sendConsentTemplate: true });

    const form = config.buildFormState?.({
      ...ROW,
      sendConsentTemplate: true,
    }) as Record<string, any>;
    expect(form.sendConsentTemplate).toBe(true);
  });

  it('round-trips bodies.image fields when loading and saving a template', () => {
    const form = config.buildFormState?.({
      ...ROW,
      bodies: {
        ...ROW.bodies,
        image: {
          body: '<h1>Prescription for {{prescription.patientName}}</h1>',
          format: 'jpeg',
          width: 600,
          height: 800,
          filename: 'prescription',
          caption: 'Your prescription',
        },
      },
    }) as Record<string, any>;

    expect(form).toMatchObject({
      imageBody: '<h1>Prescription for {{prescription.patientName}}</h1>',
      imageFormat: 'jpeg',
      imageWidth: '600',
      imageHeight: '800',
      imageFilename: 'prescription',
      imageCaption: 'Your prescription',
    });

    const payload = config.buildUpdatePayload?.(
      {
        imageBody: '<h1>Updated {{prescription.patientName}}</h1>',
        imageFormat: 'png',
        imageWidth: '640',
        imageHeight: '',
        imageFilename: 'rx',
        imageCaption: '',
      },
      ROW
    ) as Record<string, any>;

    expect(payload.bodies.image).toEqual({
      body: '<h1>Updated {{prescription.patientName}}</h1>',
      format: 'png',
      width: 640,
      filename: 'rx',
    });
    // Existing channel bodies are preserved.
    expect(payload.bodies.whatsapp).toEqual({ body: 'Hi {{customer.name}}' });
  });

  it('creates a template with an image body', () => {
    const payload = config.buildCreatePayload?.({
      organizationId: null,
      code: 'prescription_image',
      name: 'Prescription image',
      description: '',
      enabled: true,
      imageBody: '<h1>Prescription</h1>',
      imageFormat: 'jpeg',
      imageWidth: '800',
      imageHeight: '600',
      imageFilename: 'prescription',
      imageCaption: 'Your prescription',
    }) as Record<string, any>;

    expect(payload.bodies.image).toEqual({
      body: '<h1>Prescription</h1>',
      format: 'jpeg',
      width: 800,
      height: 600,
      filename: 'prescription',
      caption: 'Your prescription',
    });
  });

  it('normalises legacy sampleValue and parameter_name when loading a row', () => {
    const form = config.buildFormState?.({
      ...ROW,
      bodies: {
        ...ROW.bodies,
        whatsapp_template: {
          name: 'order_confirmation',
          language: 'en',
          body: 'Hi',
          parameterFormat: 'named',
          components: [
            {
              type: 'body',
              parameters: [
                {
                  source: 'attribute',
                  key: 'customer.name',
                  parameter_name: 'customer_name',
                  sampleValue: 'Customer',
                },
              ],
            },
          ],
        },
      },
    }) as Record<string, any>;

    expect(form.parameterFormat).toBe('named');
    expect(form.components[0].parameters[0]).toEqual(
      expect.objectContaining({
        key: 'customer.name',
        parameterName: 'customer_name',
        sampleOrFallback: 'Customer',
      })
    );
  });
});
