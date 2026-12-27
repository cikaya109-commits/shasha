/**
 * Legal texts – ENGLISH TRANSLATION (draft). The German version (de.ts) is the original.
 * Not yet shown in the app: it is added to BY_LANG in index.ts only after legal review.
 * Structure must match de.ts exactly (same documents, sections and paragraphs).
 */
import { COMPANY, LEGAL_UPDATED } from './company';
import { DOCS_DE, type LegalDoc, type LegalDocId } from './de';

const c = COMPANY;

const privacy: LegalDoc = {
  title: 'Privacy Policy',
  sections: [
    {
      h: '1. Who is responsible?',
      p: [
        `The app «shayra.» is operated by ${c.name}, ${c.address}, which is responsible for your data. Contact for all privacy questions: ${c.email}.`,
        'This policy applies to the app and to our websites. It is based on the Swiss Federal Act on Data Protection (FADP) and, for people in the EU and the United Kingdom, on the General Data Protection Regulation (GDPR and UK GDPR).',
      ],
    },
    {
      h: '2. What data we process',
      p: [
        'Sign-in: your mobile number (for the SMS code and to sign you in).',
        'Profile: first name, gender, date of birth (others only see your age), country, city, nationality, occupation, education, height, weight (optional), marital status, children, languages, preferred time to marry, willingness to relocate, income range (optional), your texts («About me», «Ideal partner») and your photos.',
        'Faith and values: your answers in the values questionnaire (e.g. about prayer, headscarf, family) and – for women – your headscarf/niqab information in your profile. These are sensitive personal data (Art. 5 FADP) and special categories of personal data (Art. 9 GDPR). We only process them with your explicit consent, which you give separately when you register.',
        'Use of the app: whom you show interest in or skip, your matches, messages and voice messages, read receipts, reports and blocks, settings (e.g. pause, ghost, notifications). If you take a screenshot in a chat or on a match’s profile, we store the time and the place (chat or profile); the other person sees a notice about it in the chat.',
        'Calls: when, with whom, whether audio or video, whether answered and how long (for the daily limit and the call log). Sound and picture are only transmitted live between the two of you and are never recorded or stored – neither by us nor by our service provider.',
        'Wali (optional, women only): if you invite a trusted person (e.g. your father or brother) as your wali, we store their mobile number, their relationship to you and when they joined.',
        'Recommendations (tazkiya): name, relationship and text of the person who recommends you. We store their mobile number only as an unreadable fingerprint, so that nobody can recommend more than once.',
        'Verification (optional): the result of the ID and face check (verified yes/no). ID images and the selfie are processed only by our service provider Veriff; we do not receive them.',
        'Gold gifts: which gifts you bought (duration, purchase date, code, whether redeemed) and which you redeemed. The recipient does not see who paid; the buyer only sees whether their code was redeemed, not by whom.',
        'Invite friends: your invite code, who joined with your code (you only see the number, never names), whether you were invited yourself, the rewards, and the days on which you opened the app (date only, kept for at most 60 days; used only to show the “Invite friends” hint at the right time). So that only new people count, we store an irreversible fingerprint of every phone number. It is kept even after the account is deleted so the same number cannot count as “new” more than once; the number itself cannot be recovered from it.',
        'Interest with a message: your credit, your purchases (amount, store, date, whether refunded) and the sentences you sent or received. Only the person it is sent to sees the sentence. We check it automatically for contact details, requests for money and insults; after a report our team can read it and hide it.',
        'Daily reminder: when you last opened the app (only the latest time). With it we send you “Your suggestions for today are here” at 7 pm your time, at most once a day – only if you have not opened the app that day, there are open suggestions, and you used the app in the last 14 days. No names or photos. Turn it off under Profile → “Daily reminder”.',
        'Reminder after a longer break: if you have not opened the app for 14 days or more, we send you “New suggestions are waiting for you” at 7 pm your time – at most once every 30 days, only if there are open suggestions, and not at all after 90 days without a visit. No names or photos. Turn it off under Profile → “Reminder after a longer break”.',
        'Tips in chat: depending on how long you have known each other, we show at most one small card in the chat (e.g. a conversation question, wali, call, questions before nikah, meeting with family, success story). For this the server only counts when and how many messages exist – it does not read any content. We only store which card you have seen. No notifications on your phone. Turn it off under Profile → “Tips in chat”.',
        'Ramadan and Eid: on the festive days the app shows a greeting card. On the first day of Eid we send you “Eid Mubarak” once at 9 am your time – no names, no additional data (we only use your time zone). Turn it off under Profile → “Eid greetings”.',
        'Success stories (optional): if you found each other on shayra., one of you can write your story (text, optionally city and month of nikah). It only appears if both agree and our team has reviewed it (we may shorten it). Each person chooses whether their name appears as an initial or first name and whether the story may also be shown on our website. No photos, no surnames. Other members see the story in the app under “Discover”. Each person can withdraw consent at any time in the app (chat → ⋯ → “We found each other on shayra.”) or by email; the story then disappears immediately. If an account is deleted, an approved story remains with initial/first name only until someone withdraws.',
        'Subscription (Gold): whether and until when you have Gold. Others see a Gold badge on your profile while your subscription is active (not how long or which plan). We never see payment data; payment is handled by Apple or Google.',
        'Mahr (optional, women only): your idea of the mahr. Only you can see it. Only if you turn on «Show after a match» does the person you have an active match with see it. Turning it off takes effect immediately.',
        'Technical: an identifier for push notifications (and one for calls on the iPhone), time zone, app language, times of sign-in and actions.',
      ],
    },
    {
      h: '3. What we use the data for',
      p: [
        'To show you suitable suggestions, to enable matches and chats and to operate the app (contract).',
        'For your safety and the safety of others: photo checks, detecting contact details and links in texts, handling reports, blocking accounts after violations (legitimate interest).',
        'We use faith and values information only to suggest suitable profiles and to calculate how well you match. Others never see your answers in the questionnaire, only the result in %; your headscarf/niqab information is shown in your profile (consent).',
        'We do not sell data, show no advertising and create no advertising profiles.',
      ],
    },
    {
      h: '4. Who sees your data',
      p: [
        'Other members only see your profile when you are suggested to each other. Your photos stay blurred until both of you have shown interest. Nobody sees your phone number, your date of birth or your private details.',
        'Messages are seen only by the two people in a match – and, if a woman has invited a wali, by this wali. He reads her chats from the day he joined (texts, voice messages and call entries such as «Video call · 12 min», never the sound or picture of calls), but cannot write anything himself. Both people in the chat see a notice that a wali is reading along. The woman can remove the wali at any time.',
        'Our team only sees content if it has been reported or if we have to investigate misuse.',
      ],
    },
    {
      h: '5. Service providers',
      p: [
        'We work with carefully selected service providers who process your data only on our behalf:',
        'Supabase (database, storage, sign-in) – servers in Frankfurt (EU).',
        'Sightengine (checking new photos for nudity and a face) – France (EU).',
        'Veriff (ID and face check, only if you verify yourself) – Estonia (EU).',
        'Vonage (sending the SMS code) – United Kingdom/USA.',
        'Stream (transmission of audio and video calls; receives a random account ID and your first name; sound and picture are only relayed, not recorded) – servers in the EU, company in the USA. So that a call also rings when the app is closed, Stream sends a call notification via the Apple Push Notification service containing the caller’s first name and the type of call (audio or video). The iPhone shows it in its call screen; shayra. calls do not appear in the iPhone’s call history.',
        'Expo (delivery of push notifications and websites) – USA. If you turn off «Preview in notifications», the notification contains no message text.',
        'RevenueCat (management of the Gold subscription; receives a random account ID and the purchase data, no name) – USA.',
        'Sentry (error and crash reports from the app: screen, device type, app version and technical error text; without name, phone number, IP address, messages or photos) – servers in Frankfurt (EU). Reports are deleted after 90 days at the latest.',
        'Apple and Google (app stores, payment of the subscription) under their own privacy policies.',
        'For service providers in countries without an adequate level of data protection (e.g. the USA), we safeguard the transfer with the European Commission’s Standard Contractual Clauses or an equivalent guarantee.',
      ],
    },
    {
      h: '6. How long we keep data',
      p: [
        'As long as your account exists. Ended conversations remain readable for 7 days and are then no longer visible to either person.',
        'If you delete your account, you are invisible immediately and your matches and chats disappear. After 30 days we permanently delete your account with all data, photos and voice messages. Until then you can cancel the deletion.',
        'Exception for bans: if an account was banned for breaking the rules, after deletion we only keep an unreadable fingerprint of the mobile number and the number of bans. It cannot be turned back into the number without our secret key. This prevents banned people from signing up again and again (after 2 bans the number is permanently blocked).',
        'Veriff and RevenueCat keep data according to their own retention periods (e.g. because of legal obligations). On request, we ask them to delete it.',
        'Data that we are required by law to keep (e.g. accounting records) is kept for as long as prescribed.',
      ],
    },
    {
      h: '7. Your rights',
      p: [
        'You can at any time request information about your data, have incorrect data corrected, have data deleted, receive a copy of your data and object to processing. You can change many details directly in the app; you delete your account under Profile → «Delete account».',
        'You can download a copy of your data directly in the app: Profile → Legal → «Download my data». You receive a ZIP file with your details (data.json), your own photos and your own voice messages (up to 40 MB, newest first; we send older ones on request). Messages and profiles of other people and the information on who reported you are not included, to protect them. The download link is valid for 1 hour, the file is deleted after 24 hours; you can request it once a day.',
        'You can withdraw your consent to the faith information at any time in the app (Profile → Faith information). We then immediately delete your answers in the values questionnaire and your headscarf/niqab information. Your account remains; without this information, however, there is no match percentage. You can consent again later.',
        `To do so, write to us at ${c.email}. You can also lodge a complaint with the Swiss Federal Data Protection and Information Commissioner (FDPIC) or with the data protection authority of your country.`,
      ],
    },
    {
      h: '8. Security',
      p: [
        'Data is transmitted encrypted. Access is limited by strict rules in the database: each person only sees what they are allowed to see. Photos are only delivered via short-lived links; we remove hidden image information (e.g. the location where the photo was taken) when you upload.',
      ],
    },
    {
      h: '9. Age',
      p: ['shayra. is only for people aged 18 and over. We delete accounts of younger people.'],
    },
    {
      h: '10. Changes',
      p: [`If we change this policy significantly, we will inform you in the app. Last updated: ${LEGAL_UPDATED}.`],
    },
  ],
};

const terms: LegalDoc = {
  title: 'Terms of Use',
  sections: [
    {
      h: '1. Provider and scope',
      p: [
        `The app «shayra.» is operated by ${c.name}, ${c.address} («we»). These terms apply to everyone who uses the app or our websites. By registering, you agree to them.`,
      ],
    },
    {
      h: '2. Who may take part',
      p: [
        'shayra. is for Muslim women and men aged 18 and over who are looking for a serious connection. You may only have one account and must provide truthful information.',
        'We may refuse, pause or ban an account if these requirements are not met or if the rules of shayra are broken.',
      ],
    },
    {
      h: '3. What we offer',
      p: [
        'Every day we show you suggestions that match your filter and your values, and after mutual interest we enable a chat. We do not arrange marriages and do not guarantee success. We do not fully check the information of other members; a verification only confirms the ID and the face.',
        'Safety features (photo protection, reporting, blocking, verification) are always free of charge.',
      ],
    },
    {
      h: '4. Gold subscription',
      p: [
        'With Gold you get additional features (e.g. more suggestions per day, ghost mode, seeing who is interested in you). You see the price and term in the app before you buy.',
        'Purchase and payment are handled by Apple (App Store) or Google (Google Play). The subscription renews automatically unless you cancel it in your phone’s settings at least 24 hours before it expires. Refunds are subject to the rules of Apple or Google.',
        'If you delete your account, the subscription continues with the store. Please cancel it yourself in your phone’s settings.',
        'Gold gift: you can buy Gold for 1 or 3 months as a one-time purchase (not a subscription, no renewal) and pass on the code. The code is valid for 12 months from purchase and can be redeemed once; it cannot be exchanged for money. Refunds go only to the buyer under the rules of Apple or Google; a code that has not been redeemed then becomes invalid. Whoever redeems a code gets the Gold time added to their account (added at the end if Gold is already running).',
        'Invite friends: you get 7 days of Gold (added at the end, no renewal) for every new person who enters your code within their first 7 days, completes their profile and has an approved photo; at most 5 times in 12 months. Only phone numbers that have never been on shayra. count. The invited person gets nothing. The reward cannot be exchanged for money. Abuse (e.g. fake accounts) leads to loss of the reward and may lead to a ban. We may change or end the offer at any time; Gold days already received remain.',
        'Interest with a message: when showing interest you can send a short sentence (at most 150 characters) to a person you do not have a match with yet – at most once per person. With Gold, 1 message per 7 days is included; otherwise you buy credit as a one-time purchase (not a subscription). Credit does not expire, cannot be transferred and cannot be exchanged for money. Refunds follow the rules of Apple or Google; refunded credit is deducted. A message that has been sent cannot be taken back; if we hide it because of a violation, no credit is returned. Contact details, requests for money and impolite texts are not allowed.',
      ],
    },
    {
      h: '5. Your obligations',
      p: [
        'Follow the rules of shayra. You are responsible for your content (texts, photos, messages) and may only upload photos that show you and to which you hold the rights.',
        'You grant us the right to display your content in the app for as long as your account exists. You may not use the app for advertising, requests for money or other commercial purposes.',
      ],
    },
    {
      h: '6. Bans',
      p: [
        'In case of violations, we may remove content and pause or ban your account. After a ban, you may sign up again once with the same number; after a second ban, the number is permanently blocked.',
      ],
    },
    {
      h: '7. Deleting your account',
      p: [
        'You can delete your account at any time in the app (Profile → «Delete account»). You are then invisible immediately; after 30 days everything is permanently deleted (see the Privacy Policy).',
      ],
    },
    {
      h: '8. Liability',
      p: [
        'Be careful when meeting people from the app: meet in a public place, inform your family and never send money. We are not liable for the behaviour of other members. Otherwise, we are only liable for intent and gross negligence, to the extent permitted by law.',
        'We do our best to keep the app working at all times, but cannot guarantee this.',
      ],
    },
    {
      h: '9. Changes',
      p: ['We may change these terms. We will inform you of significant changes in the app; where necessary, we will ask for your consent again.'],
    },
    {
      h: '10. Governing law and place of jurisdiction',
      p: [
        `Swiss law applies. The place of jurisdiction is the registered office of ${c.name}. Mandatory rights of consumers in their country of residence remain reserved. Last updated: ${LEGAL_UPDATED}.`,
      ],
    },
  ],
};

const rules: LegalDoc = {
  title: 'Rules of shayra.',
  sections: [
    {
      h: 'What shayra. is for',
      p: ['shayra. is for Muslim women and men who seriously want to marry. Treat everyone the way you and your family would like to be treated.'],
    },
    {
      h: 'What we want to see',
      p: [
        'Honest information and real, recent photos of yourself.',
        'Respectful, decent language – even if you are not interested.',
        'Ending a conversation kindly instead of simply disappearing.',
        'Involving the family when things get serious.',
      ],
    },
    {
      h: 'What is not allowed',
      p: [
        'Being under 18 or taking part without a serious intention to marry.',
        'False information, other people’s photos or multiple accounts.',
        'Insults, threats, harassment or pressure.',
        'Suggestive or revealing photos and messages.',
        'Asking for money, business, advertising or links to other services.',
        'Writing phone numbers or usernames in public profile texts (in the chat after a match, you can decide for yourself).',
        'Hatred towards others because of their origin, skin colour, school of law (madhhab) or religious practice.',
      ],
    },
    {
      h: 'What happens in case of violations',
      p: [
        'Report violations directly in the profile or chat. We review reports as quickly as possible, usually within 24 hours. The person reported does not find out who reported them.',
        'Depending on the severity: a warning, a pause or a ban. After a ban, there is one last chance with the same number; after the second ban, the number is permanently blocked.',
        'If there is a danger to life or limb, contact the police immediately.',
      ],
    },
  ],
};

const imprint: LegalDoc = {
  title: 'Legal notice',
  sections: [
    {
      h: 'Provider',
      p: [c.name, c.address, `Email: ${c.email}`, `UID (company ID): ${c.uid}`],
    },
    {
      h: 'Responsible for the content',
      p: [`${c.name}, represented by its management.`],
    },
    {
      h: 'Sources',
      p: ['List of places of residence: GeoNames (geonames.org), licence CC BY 4.0.'],
    },
  ],
};

const deletion: LegalDoc = {
  title: 'Delete account',
  sections: [
    {
      h: 'In the app (easiest)',
      p: [
        'Open shayra. → Profile → at the very bottom «Delete account». Type the word shown to confirm.',
        'You are invisible to everyone immediately; your matches and chats disappear. After 30 days your account, photos, voice messages and answers are permanently deleted. Until then you can sign in again and choose «Keep account».',
      ],
    },
    {
      h: 'Without the app',
      p: [
        `You no longer have the app? Write to us yourself at ${c.email} with the mobile number of your account. We will confirm the deletion after checking that the account belongs to you.`,
      ],
    },
    {
      h: 'What remains',
      p: [
        'Only if an account was banned for violations: an unreadable fingerprint of the mobile number and the number of bans (see the Privacy Policy). You must cancel a Gold subscription with Apple or Google yourself in your phone’s settings.',
      ],
    },
  ],
};

/** Kinderschutz: die deutsche Seite enthält schon die englische Fassung. */
const childSafety: LegalDoc = { title: 'Child safety', sections: DOCS_DE['child-safety'].sections.slice(-1).map((s) => ({ ...s, h: 'Child safety standards' })) };

export const DOCS_EN: Record<LegalDocId, LegalDoc> = { privacy, terms, rules, imprint, delete: deletion, 'child-safety': childSafety };
