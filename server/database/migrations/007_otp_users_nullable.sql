-- OTP users sign up with only an email or a phone number,
-- so name, email, phone and password must be allowed to be empty (NULL).
-- email keeps its UNIQUE index (MySQL allows many NULLs in a UNIQUE column).
ALTER TABLE users
  MODIFY name     VARCHAR(100) NULL,
  MODIFY email    VARCHAR(255) NULL,
  MODIFY phone    VARCHAR(20)  NULL,
  MODIFY password VARCHAR(255) NULL;
