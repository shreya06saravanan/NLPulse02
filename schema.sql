CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('patient','doctor')),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'en',
  birth_year INT,
  allergies_enc TEXT NOT NULL DEFAULT '',
  terms_version TEXT NOT NULL,
  consent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  active_profile INT,
  device_key_hash TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One row per person looked after by an account. The health record is one encrypted JSON document.
CREATE TABLE IF NOT EXISTS profiles (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data_enc TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS doctors (
  user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  specialty TEXT NOT NULL,
  qualifications TEXT NOT NULL DEFAULT '',
  experience_years INT NOT NULL DEFAULT 0 CHECK (experience_years BETWEEN 0 AND 70),
  fee INT NOT NULL DEFAULT 500 CHECK (fee >= 0),
  report_fee INT NOT NULL DEFAULT 99 CHECK (report_fee >= 0),
  achievements TEXT NOT NULL DEFAULT '',
  languages JSONB NOT NULL DEFAULT '["en"]',
  hospital TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  registration_no TEXT NOT NULL DEFAULT '',
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  accepting BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS availability (
  doctor_id INT NOT NULL REFERENCES doctors(user_id) ON DELETE CASCADE,
  weekday INT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_min INT NOT NULL,
  end_min INT NOT NULL CHECK (end_min > start_min),
  slot_minutes INT NOT NULL DEFAULT 30 CHECK (slot_minutes BETWEEN 10 AND 120),
  PRIMARY KEY (doctor_id, weekday)
);

CREATE TABLE IF NOT EXISTS favourites (
  patient_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doctor_id INT NOT NULL REFERENCES doctors(user_id) ON DELETE CASCADE,
  PRIMARY KEY (patient_id, doctor_id)
);

CREATE TABLE IF NOT EXISTS appointments (
  id SERIAL PRIMARY KEY,
  patient_id INT NOT NULL REFERENCES users(id),
  doctor_id INT NOT NULL REFERENCES doctors(user_id),
  starts_at TIMESTAMPTZ NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('in_person','video')),
  status TEXT NOT NULL CHECK (status IN ('pending_payment','confirmed','completed','cancelled')),
  symptoms_enc TEXT NOT NULL DEFAULT '',
  profile_id INT REFERENCES profiles(id),
  intake_enc TEXT NOT NULL DEFAULT '',
  cancel_reason_enc TEXT NOT NULL DEFAULT '',
  video_suggested BOOLEAN NOT NULL DEFAULT FALSE,
  video_note TEXT NOT NULL DEFAULT '',
  consent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  hold_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS one_booking_per_slot ON appointments (doctor_id, starts_at) WHERE status <> 'cancelled';

CREATE TABLE IF NOT EXISTS payments (
  id SERIAL PRIMARY KEY,
  appointment_id INT NOT NULL REFERENCES appointments(id),
  patient_id INT NOT NULL REFERENCES users(id),
  purpose TEXT NOT NULL CHECK (purpose IN ('consultation','report')),
  amount INT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('success','failed','refunded')),
  method TEXT NOT NULL,
  reference TEXT NOT NULL,
  failure_reason TEXT NOT NULL DEFAULT '',
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS one_success_per_purpose ON payments (appointment_id, purpose) WHERE status = 'success';

CREATE TABLE IF NOT EXISTS reports (
  id SERIAL PRIMARY KEY,
  appointment_id INT NOT NULL UNIQUE REFERENCES appointments(id),
  doctor_id INT NOT NULL REFERENCES doctors(user_id),
  patient_id INT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','in_review','finalized')),
  content_enc TEXT NOT NULL,
  readback_hash TEXT NOT NULL DEFAULT '',
  readback_method TEXT NOT NULL DEFAULT '',
  safety JSONB NOT NULL DEFAULT '{}',
  finalized_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS prescriptions (
  id SERIAL PRIMARY KEY,
  report_id INT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  medicine_enc TEXT NOT NULL,
  dose_enc TEXT NOT NULL,
  frequency TEXT NOT NULL,
  duration TEXT NOT NULL,
  instructions_enc TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS report_access_log (
  id SERIAL PRIMARY KEY,
  report_id INT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  user_id INT NOT NULL REFERENCES users(id),
  action TEXT NOT NULL,
  at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS videos (
  id SERIAL PRIMARY KEY,
  topic TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  source TEXT NOT NULL,
  added_by INT REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS recommendations (
  id SERIAL PRIMARY KEY,
  doctor_id INT NOT NULL REFERENCES doctors(user_id),
  patient_id INT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ratings (
  appointment_id INT PRIMARY KEY REFERENCES appointments(id),
  patient_id INT NOT NULL REFERENCES users(id),
  doctor_id INT NOT NULL REFERENCES doctors(user_id),
  stars INT NOT NULL CHECK (stars BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS feedback (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id),
  module TEXT NOT NULL CHECK (module IN ('emergency','consultation','guidance','translation')),
  stars INT NOT NULL CHECK (stars BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS corrections (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL CHECK (kind IN ('answer','translation')),
  lookup_key TEXT NOT NULL,
  source_text_enc TEXT NOT NULL,
  original_enc TEXT NOT NULL,
  corrected_enc TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','personal')),
  reviewed_by INT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  text_enc TEXT NOT NULL,
  at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS translation_sessions (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doctor_lang TEXT NOT NULL,
  patient_lang TEXT NOT NULL,
  transcript_enc TEXT NOT NULL,
  consent_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS emergency_requests (
  id SERIAL PRIMARY KEY,
  transcript_enc TEXT NOT NULL DEFAULT '',
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  link TEXT NOT NULL DEFAULT '',
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS signals (
  id SERIAL PRIMARY KEY,
  appointment_id INT NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  sender_id INT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS voice_logs (
  id SERIAL PRIMARY KEY,
  profile_id INT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  saved_by INT NOT NULL REFERENCES users(id),
  data_enc TEXT NOT NULL,
  at TIMESTAMPTZ NOT NULL DEFAULT now()
);
