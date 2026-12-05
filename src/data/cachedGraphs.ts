import type { JitPrepBriefing, PrepNodeData } from '../types';

export interface CachedEventDiscovery {
  needsPrep: boolean;
  triageReason: string;
  nodes: PrepNodeData[];
}

export const PRESEEDED_CACHED_DISCOVERY: Record<string, CachedEventDiscovery> = {
  'evt-lunch': {
    needsPrep: false,
    triageReason: 'Just a casual lunch with friends — nothing you need to prepare ahead of time.',
    nodes: [],
  },
  'evt-gatech': {
    needsPrep: true,
    triageReason:
      'Going on exchange to Georgia Tech in the U.S. requires exchange sponsorship paperwork, a J-1 student visa, health clearance, and arrival check-in.',
    nodes: [
      {
        id: 'evt-gatech-root',
        title: 'Georgia Tech Exchange - Spring 2027',
        type: 'event',
        description:
          'Start your Spring 2027 non-degree exchange semester at Georgia Tech in Atlanta.',
        whyItMatters: 'Everything below makes sure you can legally enter the U.S. and register for classes.',
        stage: 'travel',
        dependsOn: ['j1-visa-stamp', 'gt-health-immunization', 'gt-housing-checkin'],
        outputs: ['Active J-1 student exchange semester in Atlanta'],
        requirementLevel: 'required',
        condition: null,
        sourceUrl: 'https://oie.gatech.edu/isss/exchange-students',
        sourceTitle: 'Georgia Tech OIE — Incoming Exchange Students',
        notes: 'Verify Spring 2027 orientation and class start dates on the official Georgia Tech academic calendar.',
        depth: 0,
        isActionable: false,
      },
      // Depth 1 (Travel & Visa Output)
      {
        id: 'j1-visa-stamp',
        title: 'Get your passport back with your J-1 visa stamped inside',
        type: 'external_processing',
        description:
          'After your interview is approved, the U.S. Embassy prints the J-1 visa sticker into your passport and sends it back to you.',
        whyItMatters: 'You need your physical passport back in hand to fly to Atlanta (and for any other overseas trip).',
        waitingMessage: 'The U.S. Embassy is printing your J-1 visa into your passport and arranging return delivery.',
        stage: 'interview',
        dependsOn: ['j1-visa-interview'],
        outputs: ['J-1 Visa foil stamped inside Singapore passport'],
        requirementLevel: 'required',
        condition: null,
        sourceUrl: 'https://travel.state.gov/content/travel/en/us-visas/study/exchange.html',
        sourceTitle: 'U.S. Department of State — Exchange Visitor Visa',
        notes: 'Processing and courier return times are not guaranteed — verify current guidance on the official embassy site.',
        depth: 1,
        isActionable: false,
        physicalResources: ['passport'],
      },
      {
        id: 'gt-health-immunization',
        title: 'Submit your health and insurance forms to Georgia Tech',
        type: 'application',
        description:
          'Upload your vaccination history and confirm your health insurance meets U.S. J-1 exchange visitor requirements.',
        whyItMatters: 'Georgia Tech puts a hold on course registration until your health and insurance forms are cleared.',
        stage: 'travel',
        dependsOn: ['nus-immunization-records', 'ds-2019'],
        outputs: ['Stamps Health Services immunization & insurance compliance clearance'],
        requirementLevel: 'required',
        condition: null,
        sourceUrl: 'https://health.gatech.edu/immunization',
        sourceTitle: 'Georgia Tech Stamps Health Services — Immunization',
        notes: 'Verify exact required vaccines and waiver deadlines on health.gatech.edu.',
        depth: 1,
        isActionable: false,
      },
      {
        id: 'gt-housing-checkin',
        title: 'Finish Georgia Tech arrival check-in and housing',
        type: 'appointment',
        description:
          'Check in with Georgia Tech’s Office of International Education (OIE) and confirm your Atlanta accommodation.',
        whyItMatters: 'This mandatory check-in activates your legal J-1 exchange status once you arrive in the U.S.',
        stage: 'travel',
        dependsOn: ['ds-2019', 'valid-passport'],
        outputs: ['Activated SEVIS status and confirmed campus/off-campus housing'],
        requirementLevel: 'required',
        condition: null,
        sourceUrl: 'https://isss.oie.gatech.edu/content/j-1-exchange-visitor-check',
        sourceTitle: 'Georgia Tech OIE — J-1 Exchange Visitor Check-In',
        notes: 'Check-in windows and housing application timelines vary by semester — verify on official site.',
        depth: 1,
        isActionable: false,
      },
      // Depth 2 (Apply, Pay & Interview)
      {
        id: 'j1-visa-interview',
        title: 'Go for your J-1 visa interview at the U.S. Embassy',
        type: 'appointment',
        description:
          'Attend a short in-person interview at 27 Napier Road, Singapore, where a consular officer reviews your exchange documents.',
        whyItMatters: 'Passing this interview is what approves your J-1 student visa for Georgia Tech.',
        stage: 'interview',
        dependsOn: ['ds-2019', 'ds-160-confirmation', 'sevis-i901-fee', 'mrv-visa-fee', 'valid-passport'],
        outputs: ['Consular visa adjudication & passport submission for visa stamping'],
        requirementLevel: 'required',
        condition: null,
        sourceUrl: 'https://sg.usembassy.gov/visas/',
        sourceTitle: 'U.S. Embassy in Singapore — Visas',
        notes: 'Check current appointment wait times and security rules on sg.usembassy.gov.',
        depth: 2,
        isActionable: false,
        physicalResources: ['passport'],
      },
      {
        id: 'ds-2019',
        title: 'Receive your DS-2019 (your exchange eligibility form from Georgia Tech)',
        type: 'external_processing',
        description:
          'Form DS-2019 (your exchange eligibility form from Georgia Tech) is the official sponsorship paper that carries your SEVIS student ID.',
        whyItMatters: 'You need the ID number on your DS-2019 before you can fill in your visa form or pay the student tracking fee.',
        waitingMessage: 'Georgia Tech is preparing your DS-2019 (your exchange eligibility form).',
        stage: 'documents',
        dependsOn: ['gt-exchange-admission', 'financial-support-proof', 'valid-passport'],
        outputs: ['Signed Form DS-2019 with SEVIS ID'],
        requirementLevel: 'required',
        condition: null,
        sourceUrl: 'https://isss.oie.gatech.edu/',
        sourceTitle: 'Georgia Tech Office of International Education',
        notes: 'Verify issuance and shipping timelines directly on isss.oie.gatech.edu.',
        depth: 2,
        isActionable: false,
      },
      {
        id: 'ds-160-confirmation',
        title: 'Fill in your visa application form (DS-160)',
        type: 'application',
        description:
          'Complete the U.S. government’s online nonimmigrant visa form (DS-160) using your passport, photo, and DS-2019 details.',
        whyItMatters: 'You need the printed barcode confirmation page to enter your embassy interview.',
        stage: 'apply',
        dependsOn: ['ds-2019', 'valid-passport', 'us-visa-photo'],
        outputs: ['Printed DS-160 barcode confirmation page'],
        requirementLevel: 'required',
        condition: null,
        sourceUrl: 'https://ceac.state.gov/genniv/',
        sourceTitle: 'CEAC — Online Nonimmigrant Visa Application (DS-160)',
        notes: 'Make sure you select Singapore as your interview location and print the barcode confirmation page.',
        depth: 2,
        isActionable: false,
      },
      {
        id: 'sevis-i901-fee',
        title: 'Pay the student tracking fee (SEVIS I-901)',
        type: 'payment',
        description:
          'Pay the mandatory U.S. government fee that activates your record in SEVIS (the U.S. exchange student tracking system).',
        whyItMatters: 'The embassy will ask for your printed I-901 payment receipt at your visa interview.',
        stage: 'apply',
        dependsOn: ['ds-2019'],
        outputs: ['Printed I-901 SEVIS fee payment receipt'],
        requirementLevel: 'required',
        condition: null,
        sourceUrl: 'https://www.fmjfee.com/i901fee/index.html',
        sourceTitle: 'DHS FMJfee — I-901 SEVIS Fee',
        notes: 'Verify the current fee amount directly on fmjfee.com before paying.',
        depth: 2,
        isActionable: false,
      },
      {
        id: 'mrv-visa-fee',
        title: 'Pay the visa interview fee (MRV) and book your slot',
        type: 'payment',
        description:
          'Pay the non-refundable visa application fee (MRV — machine-readable visa fee) through the official scheduling portal.',
        whyItMatters: 'Your payment receipt unlocks the embassy calendar so you can pick your interview date.',
        stage: 'apply',
        dependsOn: ['ds-160-confirmation'],
        outputs: ['MRV payment receipt number for embassy scheduling'],
        requirementLevel: 'required',
        condition: null,
        sourceUrl:
          'https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/fees/fees-visa-services.html',
        sourceTitle: 'U.S. Department of State — Fees for Visa Services',
        notes: 'Verify the current J-1 visa fee and accepted Singapore payment methods on the official site.',
        depth: 2,
        isActionable: false,
      },
      {
        id: 'nus-immunization-records',
        title: 'Download your Singapore vaccination records',
        type: 'document',
        description:
          'Get your official childhood and university vaccination history from HealthHub / the National Immunisation Registry.',
        whyItMatters: 'You need this record to prove your vaccinations to Georgia Tech before course registration.',
        stage: 'documents',
        dependsOn: [],
        outputs: ['Official vaccination transcript / lab titres if needed'],
        requirementLevel: 'conditional',
        condition:
          'You only need extra jabs or TB screening if your Singapore HealthHub record is missing vaccines on Georgia Tech’s list.',
        sourceUrl: 'https://www.nir.hpb.gov.sg/',
        sourceTitle: 'HPB Singapore — National Immunisation Registry',
        notes: 'Download your record early so any missing boosters can be scheduled in time. Verify required vaccines on health.gatech.edu.',
        depth: 2,
        isActionable: true,
      },
      // Depth 3 (Start right away)
      {
        id: 'valid-passport',
        title: 'Check your Singapore passport',
        type: 'document',
        description:
          'Make sure your physical Singapore passport is in good condition, valid for your exchange, and has blank pages for a visa stamp.',
        whyItMatters: 'Almost every step — from Georgia Tech’s eligibility form to your U.S. visa — requires your passport.',
        stage: 'documents',
        dependsOn: [],
        outputs: ['Valid physical Singapore passport'],
        requirementLevel: 'required',
        condition: null,
        sourceUrl: 'https://www.ica.gov.sg/documents/passport',
        sourceTitle: 'ICA Singapore — Passport Validity & Renewal',
        notes: 'Verify validity rules and ICA renewal processing times on ica.gov.sg if your passport is expiring soon.',
        depth: 3,
        isActionable: true,
        physicalResources: ['passport'],
      },
      {
        id: 'gt-exchange-admission',
        title: 'Get your Georgia Tech acceptance letter',
        type: 'document',
        description:
          'Download your official non-degree exchange acceptance letter from Georgia Tech following your NUS Student Exchange Programme nomination.',
        whyItMatters: 'Georgia Tech’s international office needs your confirmed admission before issuing your DS-2019.',
        stage: 'documents',
        dependsOn: [],
        outputs: ['Official Georgia Tech exchange admission letter'],
        requirementLevel: 'required',
        condition: null,
        sourceUrl: 'https://oie.gatech.edu/isss/exchange-students',
        sourceTitle: 'Georgia Tech OIE — Incoming Exchange Admission',
        notes: 'Follow both NUS Global Relations Office (GRO) and Georgia Tech portal checklists.',
        depth: 3,
        isActionable: true,
      },
      {
        id: 'financial-support-proof',
        title: 'Prepare proof of funds for your exchange',
        type: 'document',
        description:
          'Gather an official bank statement or scholarship letter showing you have enough funds to cover a semester in Atlanta.',
        whyItMatters: 'Georgia Tech must verify your funding before they can create your DS-2019 eligibility form.',
        stage: 'documents',
        dependsOn: [],
        outputs: ['Verified financial documentation accepted by OIE'],
        requirementLevel: 'conditional',
        condition:
          'The exact document format depends on whether you are funded by personal/family savings, NUS awards, or an external scholarship.',
        sourceUrl: 'https://isss.oie.gatech.edu/',
        sourceTitle: 'Georgia Tech OIE — Financial Verification',
        notes: 'Verify the exact minimum funding amount required for Spring 2027 on isss.oie.gatech.edu.',
        depth: 3,
        isActionable: true,
      },
      {
        id: 'us-visa-photo',
        title: 'Take a U.S. visa photo (2×2 inch)',
        type: 'document',
        description:
          'Take a recent colour photo against a plain white background with no glasses, keeping both a digital copy and a printed copy.',
        whyItMatters: 'You need the digital photo to submit your DS-160 visa form and a printed backup for the embassy.',
        stage: 'documents',
        dependsOn: [],
        outputs: ['Compliant digital photo for DS-160 and physical print backup'],
        requirementLevel: 'required',
        condition: null,
        sourceUrl:
          'https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/photos.html',
        sourceTitle: 'U.S. Department of State — Photo Requirements',
        notes: 'Check exact size and framing rules on travel.state.gov before taking your photo.',
        depth: 3,
        isActionable: true,
      },
    ],
  },
  'evt-blood-test': {
    needsPrep: true,
    triageReason:
      'A fasting blood sugar and cholesterol test requires an 8 to 10 hour fast beforehand (plain water only), bringing your NRIC and CHAS/Merdeka/Pioneer card, and planning a follow-up for your results.',
    nodes: [
      {
        id: 'evt-blood-test-root',
        title: 'Fasting blood test (blood sugar and cholesterol), CHAS GP clinic',
        type: 'event',
        description:
          '9:00 AM fasting blood glucose and cholesterol screening at a CHAS GP clinic in Singapore.',
        whyItMatters:
          'Following the fasting window and bringing your subsidy cards ensures accurate readings and the subsidised Screen for Life rate.',
        stage: 'clinic',
        dependsOn: ['bt-stop-eating', 'bt-morning-rules', 'bt-bring-cards', 'bt-cost-info', 'bt-followup'],
        outputs: ['Completed fasting blood glucose & cholesterol test'],
        requirementLevel: 'required',
        condition: null,
        sourceUrl: 'https://www.healthhub.sg/programmes/screen_for_life',
        sourceTitle: 'HealthHub — Screen for Life Health Screening',
        notes: '9:00 PM reminder on 16 Nov: Blood test tomorrow at 9 AM. Stop eating by 11 PM tonight.',
        depth: 0,
        isActionable: false,
      },
      {
        id: 'bt-last-meal',
        title: 'Finish your last proper meal by 10:30 PM on 16 Nov',
        type: 'appointment',
        description:
          'Plan to finish dinner by 10:30 PM on 16 Nov so you have a comfortable buffer before your fast begins.',
        whyItMatters:
          'Finishing dinner slightly early makes it easy to stop eating cleanly before the 11:00 PM cutoff.',
        stage: 'night_before',
        dependsOn: [],
        outputs: ['Dinner finished ahead of fasting cutoff'],
        requirementLevel: 'recommended',
        condition: null,
        sourceUrl: 'https://www.healthhub.sg/a-z/medical-and-care-facilities/health-screening',
        sourceTitle: 'HealthHub — Preparing for Health Screening',
        notes: 'A normal balanced dinner is fine — avoid heavy late-night snacks after 10:30 PM.',
        depth: 2,
        isActionable: true,
      },
      {
        id: 'bt-stop-eating',
        title: 'Stop eating by 11:00 PM on 16 Nov (fast 8–10 hours, plain water only)',
        type: 'appointment',
        description:
          'Fast for 8 to 10 hours before your 9:00 AM test with plain water only — stopping by 11:00 PM on 16 Nov puts you on the safe 10-hour side of the range.',
        whyItMatters:
          'Eating within 8–10 hours of the blood draw can spike blood sugar and triglyceride readings and invalidate the test.',
        stage: 'night_before',
        dependsOn: ['bt-last-meal'],
        outputs: ['Accurate 10-hour fasting window completed'],
        requirementLevel: 'required',
        condition: null,
        sourceUrl: 'https://www.healthhub.sg/a-z/medical-and-care-facilities/health-screening',
        sourceTitle: 'HealthHub — Fasting Guidelines for Blood Tests',
        notes: 'Proactive 9:00 PM reminder on 16 Nov: Blood test tomorrow at 9 AM. Stop eating by 11 PM tonight.',
        depth: 1,
        isActionable: true,
      },
      {
        id: 'bt-morning-rules',
        title: 'Morning of 17 Nov: no breakfast, no coffee or tea (plain water is fine)',
        type: 'appointment',
        description:
          'Skip breakfast, coffee, tea, and sweetened drinks on the morning of your test — plain water is fine and helps keep you hydrated for the blood draw.',
        whyItMatters:
          'Even black coffee or tea with milk/sugar can affect fasting glucose and cholesterol measurements.',
        stage: 'morning',
        dependsOn: ['bt-stop-eating'],
        outputs: ['Fasting state maintained until blood draw'],
        requirementLevel: 'required',
        condition: null,
        sourceUrl: 'https://www.healthhub.sg/a-z/medical-and-care-facilities/health-screening',
        sourceTitle: 'HealthHub — Morning of Your Fasting Blood Test',
        notes: 'Bring a small snack for after the blood draw if you feel hungry afterward.',
        depth: 1,
        isActionable: true,
      },
      {
        id: 'bt-bring-cards',
        title: 'Bring your NRIC and CHAS / Merdeka / Pioneer card',
        type: 'document',
        description:
          'Pack your NRIC (or Singpass Digital IC) along with your CHAS, Merdeka Generation, or Pioneer Generation card for clinic registration.',
        whyItMatters:
          'The clinic verifies your citizenship and card status to apply the subsidised Screen for Life rate.',
        stage: 'clinic',
        dependsOn: [],
        outputs: ['Eligibility verified at CHAS GP registration'],
        requirementLevel: 'required',
        condition: null,
        sourceUrl: 'https://www.healthhub.sg/programmes/screen_for_life',
        sourceTitle: 'HealthHub — Screen for Life Eligibility & Cards',
        notes: 'Keep both cards in your wallet the night before so you do not forget them in the morning.',
        depth: 2,
        isActionable: true,
      },
      {
        id: 'bt-cost-info',
        title: 'Subsidised cost: $5 or less at CHAS GP clinics',
        type: 'payment',
        description:
          'Under Screen for Life, eligible Singapore citizens pay $5 or less at CHAS GP clinics for the screening, including one follow-up consultation if needed.',
        whyItMatters:
          'Knowing the official capped fee upfront avoids surprises at the clinic counter.',
        stage: 'clinic',
        dependsOn: ['bt-bring-cards'],
        outputs: ['Subsidised screening & follow-up fee confirmed'],
        requirementLevel: 'recommended',
        condition: null,
        sourceUrl: 'https://www.healthhub.sg/programmes/screen_for_life',
        sourceTitle: 'HealthHub — Screen for Life Subsidised Fees',
        notes: 'Pioneer Generation cardholders pay $0; Merdeka Generation and CHAS Blue/Orange pay $2; other eligible Singapore citizens pay $5.',
        depth: 1,
        isActionable: true,
      },
      {
        id: 'bt-followup',
        title: 'After the test: add a results follow-up visit to your calendar',
        type: 'appointment',
        description:
          'Once your blood test is done, add a results review visit at your CHAS GP clinic to your calendar (one follow-up consultation is included if needed).',
        whyItMatters:
          'Reviewing your blood sugar and cholesterol results with your GP ensures you act on any follow-up advice promptly.',
        stage: 'clinic',
        dependsOn: ['bt-morning-rules'],
        outputs: ['Follow-up consultation scheduled to review results'],
        requirementLevel: 'recommended',
        condition: null,
        sourceUrl: 'https://www.healthiersg.gov.sg/',
        sourceTitle: 'Healthier SG — Follow-up Care with Your Family Doctor',
        notes: 'Ask the clinic reception when your lab results will be ready before leaving.',
        depth: 1,
        isActionable: true,
      },
    ],
  },
};

export function getPreseededJitBriefing(
  eventId: string,
  eventTitle: string,
  startDate: string,
  time = '09:00 AM',
  location = 'U.S. Embassy Singapore, 27 Napier Road, Singapore 258508'
): JitPrepBriefing {
  if (eventId === 'evt-visa-interview' || eventTitle.toLowerCase().includes('visa interview')) {
    if (eventId === 'evt-blood-test' || eventTitle.toLowerCase().includes('blood test')) {
    return {
      eventId,
      eventName: eventTitle,
      dateTime: `${startDate} at ${time}`,
      location,
      highlightBanner: 'Stop eating by 11:00 PM tonight',
      proactiveReminder:
        '9:00 PM reminder (16 Nov): Blood test tomorrow at 9 AM. Stop eating by 11 PM tonight.',
      checklist: {
        required: [
          {
            id: 'jit-bt-nric',
            nodeId: 'bt-bring-cards',
            title: 'Your NRIC (or Singpass Digital IC)',
            originLine:
              'Needed at the CHAS GP clinic counter to verify your identity and Singapore citizen subsidy eligibility.',
          },
          {
            id: 'jit-bt-fast',
            nodeId: 'bt-stop-eating',
            title: 'Start fasting by 11:00 PM tonight (plain water only)',
            originLine:
              '10 hours before your 9:00 AM test (the safe side of the 8–10 hour fasting range). Finish dinner by 10:30 PM.',
          },
          {
            id: 'jit-bt-morning',
            nodeId: 'bt-morning-rules',
            title: 'No breakfast, coffee, or tea tomorrow morning',
            originLine:
              'Plain water is fine and keeps you hydrated for the blood draw, but avoid all food and other drinks.',
          },
        ],
        ifApplicable: [
          {
            id: 'jit-bt-chas',
            nodeId: 'bt-bring-cards',
            title: 'CHAS / Merdeka Generation / Pioneer Generation card',
            originLine:
              'Bring your card if you hold one so the clinic applies your subsidised Screen for Life rate ($5 or less).',
          },
        ],
        supporting: [
          {
            id: 'jit-bt-fee',
            nodeId: 'bt-cost-info',
            title: 'Payment method for $5 or less (subsidised CHAS GP rate)',
            originLine:
              'Eligible Singapore citizens pay $5 or less under Screen for Life, including one follow-up consultation if needed.',
          },
          {
            id: 'jit-bt-water',
            nodeId: null,
            title: 'Plain water bottle & light snack for after the test',
            originLine:
              'You can drink plain water before the test and eat your snack immediately after the blood draw.',
          },
        ],
      },
      arrivalAndSecurity: [
        'Finish your last proper meal by 10:30 PM tonight so you stop eating cleanly by 11:00 PM (10 hours before your 9:00 AM test).',
        'Morning of the test: no breakfast, no coffee or tea — plain water is fine.',
        'Cost is $5 or less for eligible Singapore citizens at CHAS GP clinics, including one follow-up consultation if needed.',
        'Before leaving the clinic, ask when your results will be ready and add a results follow-up visit to your calendar.',
      ],
      officialSourceUrl: 'https://www.healthhub.sg/programmes/screen_for_life',
      officialSourceTitle: 'HealthHub — Screen for Life & Fasting Blood Test Guidance',
      fromCache: true,
    };
  }

  return {
      eventId,
      eventName: eventTitle,
      dateTime: `${startDate} at ${time}`,
      location,
      checklist: {
        required: [
          {
            id: 'jit-passport',
            nodeId: 'valid-passport',
            title: 'Your physical Singapore passport',
            originLine:
              'Issued by ICA Singapore — the embassy will hold onto it to print your J-1 visa if approved.',
          },
          {
            id: 'jit-ds2019',
            nodeId: 'ds-2019',
            title: 'Signed Form DS-2019 (your exchange eligibility form)',
            originLine:
              'Your official J-1 sponsorship certificate containing your SEVIS ID, sent to you by Georgia Tech.',
          },
          {
            id: 'jit-ds160',
            nodeId: 'ds-160-confirmation',
            title: 'Printed DS-160 confirmation page',
            originLine:
              'The barcode confirmation page you printed after filling in your online visa application on CEAC.',
          },
          {
            id: 'jit-sevis',
            nodeId: 'sevis-i901-fee',
            title: 'SEVIS student tracking fee receipt (I-901)',
            originLine:
              'Your payment confirmation proving you paid the mandatory DHS SEVIS fee on fmjfee.com.',
          },
          {
            id: 'jit-mrv',
            nodeId: 'mrv-visa-fee',
            title: 'Interview appointment letter & MRV fee receipt',
            originLine:
              'Your booking confirmation and visa fee payment receipt from the U.S. visa scheduling portal.',
          },
        ],
        ifApplicable: [
          {
            id: 'jit-photo',
            nodeId: 'us-visa-photo',
            title: 'One printed 2×2-inch U.S. visa photo',
            originLine:
              'Only needed as a backup in case the digital photo you uploaded to DS-160 fails to scan.',
          },
          {
            id: 'jit-old-passport',
            nodeId: null,
            title: 'Older expired passports with previous U.S. visas',
            originLine:
              'Only bring these if you have older passports showing prior U.S. visas or U.S. travel history.',
          },
        ],
        supporting: [
          {
            id: 'jit-finance',
            nodeId: 'financial-support-proof',
            title: 'Proof of funds (bank statement or scholarship letter)',
            originLine:
              'Shows the consular officer how you will pay for your Spring 2027 exchange in Atlanta.',
          },
          {
            id: 'jit-admission',
            nodeId: 'gt-exchange-admission',
            title: 'Georgia Tech acceptance letter & NUS student proof',
            originLine:
              'Your exchange acceptance from Georgia Tech plus your NUS enrollment/transcript showing you will return to Singapore.',
          },
        ],
      },
      arrivalAndSecurity: [
        'Strict security screening applies at 27 Napier Road: laptops, tablets, smartwatches, cameras, power banks, and large bags are prohibited inside the U.S. Embassy, and there is no public storage for oversized items.',
        'Bring all paperwork in a slim, clear folder so security screening is quick and calm.',
        'Verify your exact arrival buffer and current mobile phone check-in rules directly on your appointment confirmation and sg.usembassy.gov before leaving.',
      ],
      officialSourceUrl: 'https://sg.usembassy.gov/visas/',
      officialSourceTitle: 'U.S. Embassy in Singapore — Visa Appointment & Security Info',
      fromCache: true,
    };
  }

  if (eventId === 'evt-blood-test' || eventTitle.toLowerCase().includes('blood test')) {
    return {
      eventId,
      eventName: eventTitle,
      dateTime: `${startDate} at ${time}`,
      location,
      highlightBanner: 'Stop eating by 11:00 PM tonight',
      proactiveReminder:
        '9:00 PM reminder (16 Nov): Blood test tomorrow at 9 AM. Stop eating by 11 PM tonight.',
      checklist: {
        required: [
          {
            id: 'jit-bt-nric',
            nodeId: 'bt-bring-cards',
            title: 'Your NRIC (or Singpass Digital IC)',
            originLine:
              'Needed at the CHAS GP clinic counter to verify your identity and Singapore citizen subsidy eligibility.',
          },
          {
            id: 'jit-bt-fast',
            nodeId: 'bt-stop-eating',
            title: 'Start fasting by 11:00 PM tonight (plain water only)',
            originLine:
              '10 hours before your 9:00 AM test (the safe side of the 8–10 hour fasting range). Finish dinner by 10:30 PM.',
          },
          {
            id: 'jit-bt-morning',
            nodeId: 'bt-morning-rules',
            title: 'No breakfast, coffee, or tea tomorrow morning',
            originLine:
              'Plain water is fine and keeps you hydrated for the blood draw, but avoid all food and other drinks.',
          },
        ],
        ifApplicable: [
          {
            id: 'jit-bt-chas',
            nodeId: 'bt-bring-cards',
            title: 'CHAS / Merdeka Generation / Pioneer Generation card',
            originLine:
              'Bring your card if you hold one so the clinic applies your subsidised Screen for Life rate ($5 or less).',
          },
        ],
        supporting: [
          {
            id: 'jit-bt-fee',
            nodeId: 'bt-cost-info',
            title: 'Payment method for $5 or less (subsidised CHAS GP rate)',
            originLine:
              'Eligible Singapore citizens pay $5 or less under Screen for Life, including one follow-up consultation if needed.',
          },
          {
            id: 'jit-bt-water',
            nodeId: null,
            title: 'Plain water bottle & light snack for after the test',
            originLine:
              'You can drink plain water before the test and eat your snack immediately after the blood draw.',
          },
        ],
      },
      arrivalAndSecurity: [
        'Finish your last proper meal by 10:30 PM tonight so you stop eating cleanly by 11:00 PM (10 hours before your 9:00 AM test).',
        'Morning of the test: no breakfast, no coffee or tea — plain water is fine.',
        'Cost is $5 or less for eligible Singapore citizens at CHAS GP clinics, including one follow-up consultation if needed.',
        'Before leaving the clinic, ask when your results will be ready and add a results follow-up visit to your calendar.',
      ],
      officialSourceUrl: 'https://www.healthhub.sg/programmes/screen_for_life',
      officialSourceTitle: 'HealthHub — Screen for Life & Fasting Blood Test Guidance',
      fromCache: true,
    };
  }

  return {
    eventId,
    eventName: eventTitle,
    dateTime: `${startDate}${time ? ` at ${time}` : ''}`,
    location,
    checklist: {
      required: [
        {
          id: 'jit-id',
          nodeId: 'valid-passport',
          title: 'Official photo ID / Passport',
          originLine: 'Government-issued identification required for appointment check-in.',
        },
      ],
      ifApplicable: [],
      supporting: [],
    },
    arrivalAndSecurity: [
      'Confirm your appointment confirmation email and venue entry rules on the official site before departing.',
    ],
    officialSourceUrl: 'https://sg.usembassy.gov/visas/',
    officialSourceTitle: 'Official Guidance',
    fromCache: true,
  };
}
