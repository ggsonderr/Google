import type { CalendarEvent, UserProfile } from '../types';

export const DEFAULT_USER_PROFILE: UserProfile = {
  citizenship: 'Singapore citizen',
  age: 23,
  institution: 'NUS Industrial & Systems Engineering student',
  context:
    'Going on exchange to Georgia Tech (Atlanta, USA) for Spring 2027 as a non-degree exchange student',
};

export const DEMO_EVENTS: CalendarEvent[] = [
  {
    id: 'evt-visa-interview',
    title: 'US J-1 Visa Interview, US Embassy Singapore',
    startDate: '2026-11-16',
    time: '8:00 AM',
    location: 'U.S. Embassy Singapore, 27 Napier Road, Singapore 258508',
    description: 'In-person J-1 nonimmigrant exchange visitor visa consular interview.',
    isAppointment: true,
    initialVisible: true,
    linkedToEventId: 'evt-gatech',
    linkedNodeId: 'j1-visa-interview',
  },
  {
    id: 'evt-lunch',
    title: 'Lunch with friends',
    startDate: '2026-11-16',
    time: '12:30 PM',
    location: 'UTown FoodClique, NUS',
    description: 'Casual catch-up lunch with ISE coursemates.',
    isAppointment: false,
    initialVisible: true,
  },
  {
    id: 'evt-blood-test',
    title: 'Fasting blood test (blood sugar and cholesterol), CHAS GP clinic',
    startDate: '2026-11-17',
    time: '9:00 AM',
    location: 'CHAS GP Clinic, Singapore',
    description:
      'Screen for Life fasting blood glucose and lipid (cholesterol) screening at a participating CHAS GP clinic.',
    isAppointment: true,
    initialVisible: true,
  },
  {
    id: 'evt-gatech',
    title: 'Georgia Tech Exchange - Spring 2027',
    startDate: '2027-01-08',
    time: '09:00 AM',
    location: 'Georgia Institute of Technology, Atlanta, GA, USA',
    description: 'Spring 2027 non-degree student exchange semester in Atlanta.',
    isAppointment: false,
    initialVisible: true,
  },
];
