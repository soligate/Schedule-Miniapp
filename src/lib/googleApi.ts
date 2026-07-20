// Google Workspace API helpers using Google Calendar & People (Contacts) API

export async function createGoogleCalendarEvent(
  accessToken: string,
  eventData: {
    serviceName: string;
    userName: string;
    userPhone: string;
    dateTime: string;
    durationMin: number;
    notes?: string;
  }
): Promise<string | null> {
  try {
    const startTime = new Date(eventData.dateTime);
    const endTime = new Date(startTime.getTime() + eventData.durationMin * 60 * 1000);

    const event = {
      summary: `🌸 نوبت سالن زیبایی: ${eventData.serviceName}`,
      description: `مشتری: ${eventData.userName}\nشماره تماس: ${eventData.userPhone}\nتوضیحات: ${eventData.notes || 'ندارد'}\nسیستم مدیریت سالن زیبایی`,
      start: {
        dateTime: startTime.toISOString(),
        timeZone: 'Asia/Tehran',
      },
      end: {
        dateTime: endTime.toISOString(),
        timeZone: 'Asia/Tehran',
      },
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'popup', minutes: 30 },
          { method: 'email', minutes: 120 },
        ],
      },
    };

    const response = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(event),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Failed to create calendar event:', errorText);
      return null;
    }

    const data = await response.json();
    return data.id || null;
  } catch (error) {
    console.error('Error in createGoogleCalendarEvent:', error);
    return null;
  }
}

export async function createGoogleContact(
  accessToken: string,
  contactData: {
    name: string;
    phone: string;
    email: string;
  }
): Promise<boolean> {
  try {
    // We use the People API to create a new contact
    const contact = {
      names: [
        {
          givenName: contactData.name,
          familyName: 'مشتری سالن زیبایی',
        },
      ],
      phoneNumbers: [
        {
          value: contactData.phone,
          type: 'mobile',
        },
      ],
      emails: [
        {
          value: contactData.email,
          type: 'home',
        },
      ],
      biographies: [
        {
          value: 'ثبت شده از طریق سیستم نوبت‌دهی سالن زیبایی تلگرام',
        },
      ],
    };

    const response = await fetch(
      'https://people.googleapis.com/v1/people:createContact',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(contact),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Failed to create contact:', errorText);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Error in createGoogleContact:', error);
    return false;
  }
}
