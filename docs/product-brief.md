# The Pause — online mental healthcare platform brief

**Status:** Review draft based on founder questionnaire, 22 December 2026. Corrected 23 December 2026.  
**Audience:** Founder, clinical lead, developer, and independent AI reviewer.  
**Important:** Proposed items are recommendations, not decisions already made by the founder. Do not turn this brief into a claim that the platform currently provides any unlaunched service.

## 1. Vision

Take The Pause, an existing offline mental health clinic in Dwarka, Delhi, online as a recognisable, clinician-led platform. Help adults, children/families, and working professionals discover qualified care, choose a member of the team, and book sessions. Extend the service to additional vetted professionals and corporate clients over time. Maintain the physical clinic alongside online video, audio, and clinician-delivered text services.

The differentiator is **scheduled evening and late-night access** for people whose workday makes daytime appointments difficult. Publish actual clinician availability and response times. Do not claim instant or 24/7 live clinician access without a staffed rota. Booking can remain accessible at all hours.

The founder's six-month goal is a recognisable The Pause platform with a healthy flow of patients and a trusted network of clinicians. This is a goal, not an existing outcome or a numerical forecast.

## 2. Recorded founder choices

| Topic | Founder choice | Implementation reading |
| --- | --- | --- |
| Care formats | Q1 D: clinic, video, audio, therapist text chat | Plan all formats: clinic and outside-service video in Release 1, integrated video/audio and text in Release 2. Launch each only after clinical workflow, staffing, consent, and secure delivery are ready. |
| Audience | Q2 D: adults, children/families, companies | Design navigation for all three; phase service launch according to staffing. |
| Availability | Q3 A: prebooked evening/late-night sessions | Show exact bookable slots, not an emergency or 24/7 service. From Release 1, evening sessions can be attended at the clinic or online through an outside video service (founder decision, 23 December 2026). |
| Services | Q4 all: adult, child, family/couples, assessments, work stress | Each service needs a named qualified provider and its own scope, duration, fee, and intake. |
| Geography | Q5 all, including international | India and local clinic first; overseas care requires jurisdiction and professional-scope review before accepting bookings. |
| Clinician choice | Q6 B, with priority/team clearly mentioned | Patient browses team profiles and chooses; add a prominent recommended/featured team view without implying clinical ranking. |
| Initial intake | Q7 A: essentials only | Collect minimum information to reserve a slot; appropriate consent and clinical intake follow privately before care. |
| Payment | Q8 D: individual, packs, company-funded | Use a unified booking ledger; define pack terms and corporate eligibility before sale. |
| Patient features | Q9 A+B+C+D | Confirmation, reminders, rescheduling, account with bookings/payments, clinician-approved resources. No general care-team chat at first; this is separate from the scheduled therapist text sessions in Q1. |
| Professional network | Q10 C | Applications are reviewed and credentials checked by The Pause before publication or patient assignment. |
| Corporate product | Q12 C and D | Start with sessions, workshops, manager training; develop a broader EAP program in a later phase. |
| Rollout | Q15 D, but not finally decided | Architect for the complete ecosystem, release useful slices; apart from online evening sessions, exact first-release scope remains open. |
| Platform | Q16: web for now | Mobile-responsive website/web platform. Native apps are not a launch requirement. |
| Build | Q17: founder and brother building it | No fixed external build budget supplied. Estimate running costs and engineering time separately. |
| Brand | Q18: keep The Pause name | Use **The Pause**; visual identity can be refined without changing the name. |
| Operations | Q20 B | A coordinator/receptionist handles daily enquiries and booking exceptions. |

### Proposed answers to questions the founder did not understand

These are recommendations to confirm in review:

- **Q11 — clinician workspace:** Recommend **B as the first full workspace, in Release 2**: approved clinicians set availability, see their assigned patients, manage sessions and appropriate follow-ups. Add supervision, referrals, and training after the basics work. A clinician must not see another clinician's patient record just because they share the platform.
- **Q13 — employer reporting:** Recommend **B with strict privacy thresholds**: company contact sees invoices, purchased session counts, and used-session counts or other aggregate usage only where the group is large enough to avoid identifying a person. Invoices must not name employees or show session dates. The company contact does not see employee names, diagnoses, session notes, individual booking history, or therapist conversations. Do not produce small-team or narrow-filter reports that could re-identify employees.
- **Q14 — AI:** Recommend **A plus carefully selected B**: clinician-written resources and optional guided check-ins/exercises. Do not launch an AI therapy companion or automated diagnosis in the first release. Revisit AI navigation only after clinical and privacy review.

## 3. Lessons from the reference platforms

| Reference | Relevant pattern for The Pause | Boundary |
| --- | --- | --- |
| [YourDOST](https://yourdost.com/business-offerings) | Corporate counselling, workshops/training, multiple contact formats, expert application and scheduling. | Do not copy the 24/7/instant-access promise without matching staffing. |
| [Wysa](https://www.wysa.com/for-employers) | Always-available self-help and guided access to resources; aggregate employer insights. | Self-help/AI is distinct from human clinical care and is not crisis response. |
| [Rocket Health](https://www.rockethealth.app/mental-health) | Clear journey from understanding a concern to care and progress tracking, multi-session gift packs, support groups, clinician recruitment. | Do not offer psychiatry, medication, or assessments through unqualified personnel. |

These are public product patterns, not descriptions of their internal software. Source pages checked during the research: [YourDOST expert joining](https://yourdost.com/become-an-expert), [YourDOST corporate](https://yourdost.com/business-offerings), [Wysa employer offering](https://www.wysa.com/for-employers), [Wysa FAQ](https://www.wysa.com/faq), [Rocket Health business](https://www.rockethealth.app/for-business), [Rocket Health hiring](https://www.rockethealth.app/hiring), [Rocket Health gift therapy](https://www.rockethealth.app/gifttherapy).

## 4. Users and journeys

### Individual patient

1. Land on a clear service page or team profile.
2. See care format, suitable age group, clinician qualification, actual times, fee, session length, location/time zone, and cancellation policy.
3. Choose a clinician and slot; read a short privacy notice and give any consent needed for data collection; then provide essential contact details and a minimal reason/category if needed for routing.
4. Review the relevant consent, payment and rescheduling terms; receive a confirmation only after a booking is actually stored and confirmed.
5. Complete private, age-appropriate clinical intake before the appointment; access session instructions securely.
6. Attend at clinic or on an approved online channel; receive follow-up booking and clinician-approved resources.

### Parent or guardian and child

Use a distinct child-service path. Capture guardian relationship and required consent, make the child's and guardian's roles clear, and set clinician-led rules for confidentiality, safeguarding, assessment, and sharing results. Do not collect detailed child clinical history in a public contact form.

### Professional applicant and clinician

Applicant submits professional qualifications, registration where applicable, practice scope, experience, languages, format, availability, and work location. The Pause verifies identity, credentials, references as appropriate, and fit; signs an agreement; then publishes an approved profile. The clinician manages assigned bookings and records within their role. The clinical lead handles supervision and escalation.

### Corporate buyer and employee

Company requests a proposal, agrees on eligible population, session entitlement, workshop scope, contract term, payment, privacy terms, and named points of contact. Employees access care privately and select a clinician. The employer receives billing and suitably aggregated program information, never individual clinical content. Company-paid access must not make an employee's clinical record visible to HR.

### Coordinator and clinical lead

Coordinator resolves scheduling, payment, and support issues using a minimum-access operations view. Clinical lead approves professionals, defines services and eligibility, handles clinical referrals and escalations, and reviews quality without creating general access to all patient information.

## 5. Proposed release plan

**Release 1 — clinic online and bookable.** Adult individual therapy and work-stress sessions only, for patients located in India. Responsive public website; The Pause story and location; verified team profiles and service pages; published evening slots, each marked clinic or online; online sessions through an outside video service; actual booking and payment records; confirmations and reminders; a coordinator view; rescheduling rules; essential consent and privacy information, including telehealth consent; private clinical intake before the first session; patient appointment/payment area. The coordinator enters clinician availability; each clinician can securely see only their own schedule, patient intake, and session links. If a secure live-slot system is not ready, use explicit *booking request pending confirmation* language and do not collect payment for an unconfirmed appointment.

**Release 1 online-session conditions.** Do not open online slots until the outside video service has passed a privacy and legal check covering its contract and data terms, where data is stored, who can access it, and encryption. Turn recording, transcripts, and AI note-taking off. Use a private link for each session, admit only the expected participants, and keep clinical details out of meeting titles and invitations. Confirm the patient's location at booking and again at the start of the session, and have a plan for dropped calls. Audio-only sessions may use the same service if the check covers them. If the check is not finished by launch, open clinic slots only and do not advertise online sessions.

**Release 2 — hybrid care and professional network.** Secure video/audio sessions integrated into the platform, replacing the outside video service, clinician-delivered text service with defined hours and record handling, approved professional applications, full role-based clinician workspace, referrals once the basic workspace works, child/family paths, clinical assessments offered only within relevant qualifications, curated resources and check-ins. Each channel needs its own workflow and consent before opening it for bookings.

**Release 3 — corporate program.** Corporate lead and contract workflow; funded employee entitlements; invoicing; workshops and manager training; privacy-preserving aggregate reporting. Broader EAP pathways can follow if The Pause has sufficient staffing and service partners.

**Later exploration.** International access after country-by-country review; richer self-help or AI navigation after clinical/privacy review; native mobile apps only if web usage justifies them.

Release names describe a proposed sequence; the founder has decided that Release 1 includes online evening sessions through an outside video service, but has not yet finalized the rest of the Release 1 scope.

## 6. Functional specification for the developer

This section describes the full platform. Section 5 decides which release each item belongs to. Do not publish a page or open bookings for a service before its release.

### Public pages

- Home: who The Pause helps, what care looks like, bookable hours, transparent call to action.
- Adult therapy; child/adolescent; couples/family; assessments; workplace stress/burnout; corporate programs.
- Team directory and individual profiles with exact credentials, registration where applicable, languages, specialties, modalities, session format, location, availability, fee, and status.
- Pricing and policy pages, FAQs, contact, clinic address and directions, accessibility, privacy and consent notices, professional application, and corporate enquiry.
- Make the difference between **therapy**, **coaching/self-help**, **psychiatry**, and **emergency support** understandable. List only services actually staffed and offered.

### Booking and accounts

- Real availability with time zones and buffers; reserve a slot safely against double booking; explicit states: requested, held, confirmed, cancelled, completed, no-show.
- Match each payment to an actual booking or pack entitlement. Server-side payment verification, receipts, refunds and reschedule history.
- Patients can see only their own appointments/payments; clinician sees only assigned cases; coordinator sees operational minimum; corporate buyer sees no patient record.
- Send reminders without clinical details in email, SMS, or notification previews.
- Separate consent for treatment, telehealth format, minors/guardians, optional follow-up contact, and any data uses beyond care.

### Professional management

- Application is private until approved; verify professional scope and registration claims, then record the approval and reviewer.
- Provider availability, session formats, fee/compensation arrangement, assigned clients, notes where necessary, referrals, leave and cancellation handling.
- Supervision and case discussion require a defined access and disclosure policy; no open patient discussion forum.

### Corporate management

- Proposal/contract, company-funded eligibility, allowances, usage accounting, invoicing, workshop booking.
- Aggregate report generation with minimum cohort thresholds and suppression of small groups. Never expose chat transcripts, therapy notes, diagnoses, or named usage to employers.

## 7. Clinical safety, privacy, and security requirements

Before accepting real patients, the clinical lead and qualified Indian legal/privacy reviewer should check the live service model, the outside video service, consent, professional scope, child safeguarding, records, and cross-border practice. The [Mental Healthcare Act, 2017](https://www.indiacode.nic.in/indiacode/handle/123456789/2249?view_type=browse) includes confidentiality protections; implementation needs to reflect applicable law and clinical duties. The review should also cover:

- **Digital Personal Data Protection Act, 2023 and its 2025 Rules.** The main duties on organisations handling personal data are due to start on [13 May 2027](https://theprivacylabs.com/blogs/dpdp-13-november-2026-what-starts). Design for them now, and have the reviewer confirm the date and how the rules on children's data apply.
- **Online care guidelines.** The [Telemedicine Practice Guidelines, 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7736743) were written for registered medical practitioners. The reviewer should confirm which rules or professional guidance apply to The Pause's psychologists and counsellors.

Ongoing requirements:

- Prominent statement of staffed care hours and what happens outside them. Set a clear emergency escalation path; never frame an unattended chat, resource library, or bot as crisis care.
- Clinician-designed screening and referral decisions. Automated questionnaires may guide routing but do not themselves diagnose.
- Role-based access on the server, strong authentication for staff, audit history for patient-record access, encryption in transit and at rest, backups, retention/deletion rules, incident response and vendor agreements.
- Keep session content and intake data out of ordinary analytics, ad pixels, session replays, search indexing, notification previews, and corporate reports.
- For video/audio/text, choose providers and storage rules deliberately; document whether any recordings or transcripts exist. Default to no recording unless specifically required and consented to.
- Review whether the current The Pause website/backend has any patient-data exposure or fake booking confirmation before reuse. Do not launch from an unverified legacy form. This is a specific existing-project concern, not a claim that the new platform has been assessed.
- Test permission boundaries with different patient, clinician, coordinator and corporate accounts before live use.

## 8. Measures of success

Track privacy-safe operational metrics: qualified enquiries, completed bookings, attendance, rebooking, evening-slot utilisation, time to first available appointment, clinician application-to-approval conversion, corporate leads/contracts, and patient-reported service feedback. Define targets after measuring the clinic's baseline. No tracking of private session content for marketing or growth.

## 9. Open decisions for founder and reviewer

1. Exact staffed session window by day, time zone, clinician, and format (clinic or online); how text therapy is delivered and billed.
2. Remaining first-release scope and intended launch date, including which release first sells session packs (Q8). Packs are not yet assigned to a release.
3. Whether a patient can request a different clinician after choosing one and how recommendations appear without implying a clinical ranking.
4. Actual fee, session duration, pack expiry, cancellation/refund terms, clinician compensation and corporate pricing.
5. Which named clinicians are qualified and available for each adult, child, family and assessment service.
6. Whether additional clinicians will be employees, contractors, or both; supervision and quality process.
7. Corporate reporting cohort threshold and contractual privacy language.
8. Which jurisdictions beyond India are permissible for each clinician and service; do not enable overseas checkout until reviewed.
9. Existing domain, website, brand assets and codebase to retain; technical stack choice by the developer.
10. Whether proposed Q11 B, Q13 B and Q14 A+B match the founder's intent.
11. Which outside video service to use in Release 1, and who completes its privacy and legal check.
12. The founder's answer to Q19, which is missing from this brief.

## 10. Request to the independent AI reviewer

Review this as a **product and implementation brief**, not as permission to publish or process patient data. Identify unclear assumptions, unsafe care or privacy flows, missing user journeys, unrealistic staffing promises, technical dependencies, and a practical Release 1 specification for two in-house builders. Distinguish facts chosen by the founder from recommendations. Return concrete questions only where a decision genuinely blocks implementation; otherwise propose a sensible default with the reason. Do not add unverified clinical or legal claims, invent clinician qualifications, or imply live availability or services not yet staffed.
