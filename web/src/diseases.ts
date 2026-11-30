// Offline condition library: general education only. It is not complete and has not been reviewed by clinicians.
// Fields: name | other names | specialty | common signs | general care and prevention | get medical help if
const RAW = `
Common cold|cold,runny nose,जुकाम,ನೆಗಡಿ,జలుబు,சளி|General Medicine|Runny or blocked nose, sneezing, sore throat, mild fever|Rest, warm fluids, hand washing, cover sneezes. Antibiotics do not help colds|Breathing difficulty, high fever, or no improvement after 10 days
Influenza|flu,viral fever|General Medicine|Sudden fever, body ache, cough, tiredness|Rest, fluids, stay home, yearly flu vaccine as advised|Breathlessness, chest pain, confusion, or if elderly, pregnant or chronically ill
COVID-19|covid,corona|Pulmonology|Fever, cough, sore throat, tiredness, loss of smell|Test if advised, rest, fluids, limit contact, stay vaccinated as advised|Breathing difficulty, chest pain, confusion, low oxygen reading
Dengue|dengue fever,डेंगू,ಡೆಂಗ್ಯೂ,డెంగ్యూ,டெங்கு|General Medicine|High fever, severe headache, pain behind eyes, joint pain, rash|Fluids and rest; prevent mosquito bites; empty standing water. Take no painkiller without medical advice|Belly pain, repeated vomiting, bleeding, drowsiness, especially as fever falls
Malaria|मलेरिया,ಮಲೇರಿಯಾ,మలేరియా,மலேரியா|General Medicine|Fever with chills and sweating, headache, body ache|Get a blood test promptly; sleep under nets; remove standing water|Any fever in a malaria area needs testing; urgent if confusion or dark urine
Chikungunya|chikungunya fever|General Medicine|Fever, severe joint pain, rash|Rest, fluids, mosquito protection|Persistent high fever, bleeding, or joint pain limiting daily life
Typhoid|enteric fever,टाइफाइड,ಟೈಫಾಯಿಡ್,టైఫాయిడ్,டைபாய்டு|General Medicine|Gradual fever, weakness, stomach pain, constipation or diarrhoea|Testing and a full course of doctor-prescribed treatment; safe water and food; vaccine|Fever over 3 days, severe belly pain, blood in stool
Tuberculosis|tb,क्षय,ಕ್ಷಯ,క్షయ,காசநோய்|Pulmonology|Cough over 2 weeks, fever, night sweats, weight loss|Free testing and treatment at government centres; finish the full course; cover cough|Cough over 2 weeks or blood in sputum
Pneumonia|lung infection|Pulmonology|Fever, cough with phlegm, fast breathing, chest pain|Needs medical assessment; rest, fluids; vaccines as advised|Fast or difficult breathing, blue lips, drowsiness: urgent
Asthma|wheeze,दमा,ಅಸ್ತಮಾ,ఉబ్బసం,ஆஸ்துமா|Pulmonology|Wheeze, cough, chest tightness, breathlessness|Follow your written action plan, keep prescribed inhaler, avoid smoke and triggers|Cannot speak in sentences, reliever not working, blue lips: emergency
COPD|chronic bronchitis,emphysema|Pulmonology|Long-term cough, phlegm, breathlessness|Stop smoking, avoid smoke from fuels, vaccines, breathing exercises, regular review|Sudden worsening, confusion, blue lips
Acute bronchitis|bronchitis,chest cold|Pulmonology|Cough, phlegm, mild fever|Rest, fluids, avoid smoke|Cough over 3 weeks, blood, breathlessness
Sinusitis|sinus infection|ENT|Facial pain, blocked nose, thick discharge, headache|Steam or saline rinse with clean water, fluids|Swelling around eyes, high fever, symptoms over 10 days
Tonsillitis|throat infection|ENT|Sore throat, painful swallowing, fever, swollen glands|Warm fluids, salt-water gargle, rest|Drooling, cannot swallow, breathing difficulty
Ear infection|otitis,ear pain|ENT|Ear pain, fever, discharge, reduced hearing|Keep ear dry; put nothing inside|Discharge, swelling behind ear, symptoms over 2 days
Allergic rhinitis|hay fever,dust allergy|ENT|Sneezing, itchy nose and eyes, clear discharge|Avoid dust and known triggers, wash bedding|Disturbed sleep or wheezing
Conjunctivitis|pink eye,eye flu,आँख आना|General Medicine|Red, watery or sticky eyes|Wash hands, do not share towels, avoid self-bought eye drops|Eye pain, vision change, light sensitivity
Cataract|cloudy vision,मोतियाबिंद|General Medicine|Cloudy vision, glare, faded colours|Eye check-up; surgery is the usual treatment|Sudden vision loss or eye pain
Glaucoma|eye pressure|General Medicine|Often silent; side vision loss|Regular eye tests, follow prescribed drops|Sudden painful red eye with blurred vision: emergency
Hypertension|high blood pressure,bp,रक्तचाप,ರಕ್ತದೊತ್ತಡ,రక్తపోటు,ரத்த அழுத்தம்|Cardiology|Usually no symptoms|Less salt, activity, healthy weight, no tobacco, take prescribed treatment daily|Very high reading with chest pain, severe headache, weakness or vision change
Low blood pressure|hypotension|General Medicine|Dizziness, fainting, tiredness|Rise slowly, stay hydrated|Fainting, chest pain, confusion
Coronary heart disease|angina,heart disease,हृदय रोग|Cardiology|Chest pressure on exertion, breathlessness|No tobacco, activity as advised, healthy diet, control sugar, pressure and cholesterol|Chest pain at rest or lasting over a few minutes: call 108
Heart attack|myocardial infarction,दिल का दौरा,ಹೃದಯಾಘಾತ,గుండెపోటు,மாரடைப்பு|Cardiology|Crushing chest pain, spread to arm or jaw, sweating, breathlessness|Call 108 immediately; sit and rest; do not drive yourself|Always an emergency
Heart failure|weak heart|Cardiology|Breathlessness lying flat, swollen legs, tiredness|Daily weight check, salt limit as advised, regular treatment|Sudden weight gain or severe breathlessness
Irregular heartbeat|arrhythmia,palpitations|Cardiology|Fluttering, racing or skipped beats|Limit caffeine and alcohol; get an ECG|Fainting, chest pain, breathlessness
High cholesterol|cholesterol,lipids|Cardiology|No symptoms|Fibre, less fried food, activity, periodic blood test|Any chest pain
Stroke|paralysis,लकवा,ಪಾರ್ಶ್ವವಾಯು,పక్షవాతం,பக்கவாதம்|Neurology|Face droop, arm weakness, speech difficulty, sudden vision loss|Note the time symptoms began and call 108|Always an emergency, even if symptoms pass
Migraine|one side headache|Neurology|Throbbing headache, nausea, light sensitivity|Regular sleep and meals, note triggers, rest in a dark room|Sudden worst-ever headache, fever with stiff neck, weakness
Tension headache|stress headache|Neurology|Band-like pressure|Rest, posture, hydration, stress control|New pattern, daily headache, after head injury
Epilepsy|seizure,fits,मिर्गी,ಮೂರ್ಛೆ,మూర్ఛ,வலிப்பு|Neurology|Seizures, staring spells|Take treatment daily. During a fit: protect the head, turn on side, put nothing in mouth|First fit, fit over 5 minutes, injury, pregnancy
Vertigo|spinning dizziness|ENT|Spinning sensation, nausea|Move slowly, avoid driving during attacks|With weakness, speech change or severe headache
Parkinson disease|tremor,shaking|Neurology|Resting tremor, slowness, stiffness|Neurologist follow-up, exercise, fall prevention|Falls, swallowing difficulty
Dementia|memory loss,alzheimer|Neurology|Memory and judgement decline|Routine, safety at home, caregiver support, check treatable causes|Sudden confusion needs urgent care
Neuropathy|nerve pain,numb feet|Neurology|Numbness, burning, tingling|Control sugar, check feet daily|Foot wounds, weakness
Meningitis|brain fever|Neurology|Fever, stiff neck, headache, rash, drowsiness|Emergency hospital care; vaccines prevent some types|Always urgent
Type 2 diabetes|diabetes,sugar,मधुमेह,ಮಧುಮೇಹ,మధుమేహం,நீரிழிவு|General Medicine|Thirst, frequent urination, tiredness, slow healing; may be silent|Balanced diet, activity, prescribed treatment, eye, kidney and foot checks|Very high or low sugar, confusion, vomiting, foot ulcer
Type 1 diabetes|juvenile diabetes|General Medicine|Thirst, weight loss, tiredness|Lifelong doctor-guided insulin and monitoring|Vomiting, deep breathing, drowsiness: emergency
Low blood sugar|hypoglycaemia,sugar low|General Medicine|Sweating, shaking, hunger, confusion|If awake and able to swallow, take a sugary drink, then food, and recheck|Unconscious or not improving: call 108
Hypothyroidism|thyroid,थायरॉइड,ಥೈರಾಯ್ಡ್,థైరాయిడ్,தைராய்டு|General Medicine|Tiredness, weight gain, feeling cold, dry skin|Blood test and daily treatment if prescribed|Severe drowsiness, swelling
Hyperthyroidism|overactive thyroid|General Medicine|Weight loss, heat intolerance, tremor, fast pulse|Doctor follow-up|Chest pain, high fever, agitation
Obesity|overweight|General Medicine|High body weight, breathlessness, joint pain|Gradual changes in diet and activity, sleep, professional support|Breathing pauses at night, chest pain
Anaemia|low blood,खून की कमी,ರಕ್ತಹೀನತೆ,రక్తహీనత,ரத்தசோகை|General Medicine|Tiredness, pale skin, breathlessness|Test for the cause; iron-rich foods with vitamin C|Fainting, chest pain, black stool
Vitamin D deficiency|vitamin d|General Medicine|Bone pain, weakness|Sensible sunlight, diet, test before supplements|Fractures, severe weakness
Vitamin B12 deficiency|b12|General Medicine|Tiredness, tingling, memory trouble|Blood test; diet or supplements as advised|Walking difficulty
Dehydration|loss of water|General Medicine|Thirst, dark urine, dizziness|Small frequent sips of water or ORS|Confusion, no urine for 8 hours, drowsy child
Heat stroke|sunstroke,लू|General Medicine|Very hot body, confusion, collapse|Call 108, move to shade, cool the body at once|Always an emergency
Gastroenteritis|diarrhoea,loose motion,stomach infection,दस्त,ಭೇದಿ,విరేచనాలు,வயிற்றுப்போக்கு|Gastroenterology|Loose stools, vomiting, cramps|ORS, light food, safe water, hand washing|Blood in stool, little urine, over 2 days, infants and elderly sooner
Food poisoning|bad food|Gastroenterology|Vomiting, cramps, diarrhoea after eating|Fluids and rest|High fever, blood, severe dehydration
Cholera|rice water stool|Gastroenterology|Profuse watery stool, rapid dehydration|Start ORS and go to hospital; safe water|Always urgent
Acidity and reflux|gerd,heartburn,acidity|Gastroenterology|Burning chest or throat, sour taste|Smaller meals, avoid late dinner, tobacco and trigger foods|Difficulty swallowing, weight loss, black stool, chest pain with sweating
Peptic ulcer|stomach ulcer,gastritis|Gastroenterology|Burning upper belly pain|Avoid painkillers unless advised, no tobacco or alcohol|Vomiting blood, black stool, sudden severe pain
Constipation|hard stool,कब्ज|Gastroenterology|Infrequent hard stools|Fibre, fluids, activity|New change after 50, blood, weight loss
Irritable bowel syndrome|ibs|Gastroenterology|Cramps, bloating, changing bowel habit|Food diary, stress care|Blood, weight loss, night symptoms
Appendicitis|appendix pain|Gastroenterology|Pain moving to lower right belly, fever, vomiting|Do not eat; go to hospital|Always urgent
Gallstones|gall bladder|Gastroenterology|Upper right pain after fatty food|Medical review|Fever, jaundice, constant pain
Jaundice|yellow eyes,पीलिया,ಕಾಮಾಲೆ,కామెర్లు,காமாலை|Gastroenterology|Yellow eyes and skin, dark urine|Testing for cause; avoid alcohol and unproven remedies|Confusion, bleeding, high fever
Hepatitis A and E|water jaundice|Gastroenterology|Fever, nausea, jaundice|Rest, safe water and food, hepatitis A vaccine|Pregnancy, confusion, persistent vomiting
Hepatitis B and C|liver virus|Gastroenterology|Often silent; tiredness|Test, hepatitis B vaccine, specialist treatment|Jaundice, swelling of belly
Fatty liver|liver fat|Gastroenterology|Usually silent|Weight control, activity, limit alcohol|Jaundice, swelling
Piles|haemorrhoids,बवासीर|Gastroenterology|Bleeding or lumps at the anus, pain|Fibre, fluids, avoid straining|Heavy bleeding, change in bowel habit
Intestinal worms|worm infection|General Medicine|Itching, belly pain, weakness|Hygiene, footwear, deworming as advised|Severe pain, weight loss
Urinary tract infection|uti,burning urine|General Medicine|Burning, frequency, lower belly pain|Fluids; urine test before antibiotics|Fever, back pain, pregnancy, child
Kidney stones|renal stone,पथरी|General Medicine|Severe side pain, blood in urine|Plenty of fluid unless restricted|Fever, no urine, unbearable pain
Chronic kidney disease|kidney failure|General Medicine|Swelling, tiredness; often silent|Control pressure and sugar, avoid unadvised painkillers|Little urine, breathlessness, confusion
Enlarged prostate|prostate|General Medicine|Weak stream, night urination|Medical review|Cannot pass urine: urgent
Menstrual cramps|period pain|Gynaecology|Cramping during periods|Warmth, activity, rest|Very heavy bleeding or pain stopping daily life
PCOS|polycystic ovary,irregular periods|Gynaecology|Irregular periods, acne, excess hair|Activity, healthy weight, gynaecologist review|Very heavy or absent periods
Pregnancy care|pregnant,गर्भावस्था,ಗರ್ಭಧಾರಣೆ,గర్భం,கர்ப்பம்|Gynaecology|Missed period, nausea|Antenatal visits, iron and folic acid as prescribed, no tobacco or alcohol|Bleeding, severe headache, fits, reduced baby movement: call 108 or 102
Menopause|hot flushes|Gynaecology|Flushes, sleep and mood change|Activity, calcium-rich food|Bleeding after menopause
Vaginal infection|white discharge|Gynaecology|Discharge, itching, odour|Gentle hygiene, cotton clothing|Pain, fever, pregnancy
Breast lump|breast cancer|Gynaecology|Lump, skin or nipple change|Know your breasts; screening as advised|Any new lump needs prompt check
Cervical cancer|cervix|Gynaecology|Often silent; abnormal bleeding|HPV vaccine and screening|Bleeding between periods or after sex
Osteoarthritis|knee pain,joint wear,घुटने का दर्द,ಮೊಣಕಾಲು ನೋವು,మోకాలి నొప్పి,மூட்டு வலி|Orthopaedics|Joint pain, stiffness|Strengthening exercise, weight control|Hot swollen joint, cannot bear weight
Rheumatoid arthritis|joint swelling|Orthopaedics|Morning stiffness, swollen small joints|Early specialist treatment, activity|Fever, rapidly worsening joints
Gout|uric acid|Orthopaedics|Sudden painful swollen toe or joint|Fluids, limit alcohol and red meat|Fever, repeated attacks
Back pain|backache,कमर दर्द|Orthopaedics|Aching or stiff back|Stay gently active, posture, safe lifting|Leg weakness, loss of bladder control, after a fall, fever
Neck pain|cervical pain|Orthopaedics|Stiff painful neck|Posture, breaks from screens, gentle movement|Arm weakness, after injury, fever
Sprain|twisted ankle|Orthopaedics|Pain and swelling after twist|Rest, ice wrapped in cloth, compression, raise|Cannot walk, deformity
Fracture|broken bone|Orthopaedics|Severe pain, deformity, swelling|Keep still, support the part, go to hospital|Bone through skin or numbness: call 108
Osteoporosis|weak bones|Orthopaedics|Silent until fracture|Calcium, vitamin D, weight-bearing exercise, fall prevention|Fracture after minor fall
Fungal skin infection|ringworm,दाद|Dermatology|Itchy ring-shaped patches|Keep dry, do not share clothes, avoid steroid creams from shops|Spreading or not improving
Scabies|night itching|Dermatology|Intense night itch, small bumps|Doctor treatment for whole household, wash linen|Skin infection
Eczema|dermatitis|Dermatology|Dry itchy patches|Moisturise, avoid irritants|Oozing, fever
Psoriasis|scaly skin|Dermatology|Thick scaly plaques|Moisturise, stress care, dermatologist|Widespread redness, joint pain
Acne|pimples,मुंहासे|Dermatology|Pimples, blackheads|Gentle washing, do not squeeze|Painful cysts, scarring
Urticaria|hives,skin allergy|Dermatology|Raised itchy weals|Note and avoid triggers|Lip or throat swelling, breathing difficulty: call 108
Severe allergic reaction|anaphylaxis|General Medicine|Swelling, wheeze, collapse|Call 108; use prescribed adrenaline pen if you have one|Always an emergency
Vitiligo|white patches|Dermatology|Pale skin patches; not infectious|Sun protection, dermatologist|Rapid spread
Chickenpox|varicella,चेचक|General Medicine|Fever, itchy blisters|Rest, fluids, avoid scratching, isolate, vaccine; avoid aspirin|Pregnancy, breathing trouble, drowsiness
Measles|खसरा|Paediatrics|Fever, cough, red eyes, rash|Isolation, fluids, vitamin A as advised, vaccine prevents it|Fast breathing, fits, drowsiness
Mumps|swollen cheeks|Paediatrics|Swollen painful jaw glands|Rest, soft food, vaccine|Severe headache, testicle pain
Hand foot mouth disease|hfmd|Paediatrics|Mouth sores, rash on hands and feet|Fluids, hygiene|Child not drinking, high fever
Fever in children|child fever,baby fever|Paediatrics|Hot body, irritability|Fluids, light clothing, watch closely|Under 3 months, fits, breathing trouble, very sleepy
Childhood diarrhoea|baby loose motion|Paediatrics|Frequent watery stool|ORS, continue breastfeeding, zinc as advised|Sunken eyes, no tears, blood, not drinking
Malnutrition|poor growth|Paediatrics|Low weight, weakness|Growth checks, balanced food, anganwadi support|Swelling, not feeding
Anxiety|panic,चिंता,ಆತಂಕ,ఆందోళన,பதட்டம்|Psychiatry|Worry, racing heart, restlessness|Slow breathing, activity, sleep, talk to someone; Tele-MANAS 14416|Thoughts of self-harm: call 112 or 14416 now
Depression|low mood,sadness,उदासी|Psychiatry|Low mood, loss of interest, sleep change|Reach out, routine, professional care; Tele-MANAS 14416|Thoughts of self-harm: call 112 or 14416 now
Insomnia|sleeplessness,नींद|Psychiatry|Trouble falling or staying asleep|Fixed wake time, no screens or caffeine late|Over 3 weeks or affecting safety
Tooth decay|cavity,tooth pain,दांत दर्द|General Medicine|Toothache, sensitivity|Brush twice daily, less sugar, dentist visit|Face swelling, fever
Gum disease|bleeding gums|General Medicine|Red bleeding gums|Gentle brushing, cleaning by dentist, no tobacco|Loose teeth, pus
Mouth ulcer|canker sore|General Medicine|Painful small sores|Salt-water rinse, soft food|Ulcer over 2 weeks
Burns|burn injury,जलना|General Medicine|Red or blistered skin|Cool under running water 20 minutes; no paste or ice|Large, deep, face or hands, electrical: call 108
Dog or animal bite|rabies,कुत्ता काटा|General Medicine|Wound, scratch|Wash with soap and water 15 minutes, go for rabies vaccine the same day|Every bite needs same-day care
Snake bite|snakebite,साँप|General Medicine|Fang marks, pain, drooping eyes|Call 108, keep still; no cutting, sucking or tight tie|Always an emergency
Leptospirosis|flood fever|General Medicine|Fever, muscle pain, red eyes after floodwater|Avoid floodwater, see a doctor early|Jaundice, little urine
HIV|aids|General Medicine|May be silent for years|Free confidential testing and lifelong treatment; safer sex|Exposure: seek care within hours
Cancer warning signs|cancer,tumour|General Medicine|Unexplained lump, weight loss, bleeding, non-healing sore|No tobacco, screening, healthy weight|Any of these signs lasting over 2 weeks
`;
export type Disease = { name: string; aliases: string[]; specialty: string; signs: string; care: string; help: string };
export const DISEASES: Disease[] = RAW.trim().split("\n").map((line) => {
  const [name, aliases, specialty, signs, care, help] = line.split("|");
  return { name, aliases: aliases.split(","), specialty, signs, care, help };
});
/** The condition whose longest name or alias appears in the text. */
export function findDisease(text: string): Disease | null {
  const low = ` ${text.toLowerCase()} `;
  let best: Disease | null = null, size = 0;
  for (const d of DISEASES) for (const term of [d.name, ...d.aliases]) {
    const t = term.toLowerCase();
    if (t.length > size && (/^[\x00-\x7f]+$/.test(t) ? new RegExp(`\\b${t.replace(/[^a-z0-9 -]/g, "")}\\b`).test(low) : low.includes(t))) { best = d; size = t.length; }
  }
  return best;
}
