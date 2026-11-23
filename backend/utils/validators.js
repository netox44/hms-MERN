const isValidEmail = (email) => {
  if (!email || typeof email !== "string") {
    return false;
  }

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
};

const isStrongPassword = (password) => {
  if (!password || typeof password !== "string") {
    return false;
  }

  return password.length >= 8;
};

const isRequired = (value) => {
  return value !== undefined && value !== null && String(value).trim() !== "";
};

const isPositiveNumber = (value) => {
  const number = Number(value);

  return Number.isFinite(number) && number >= 0;
};

const validateRegistration = ({ name, email, password }) => {
  const errors = {};

  if (!isRequired(name)) {
    errors.name = "Name is required.";
  }

  if (!isValidEmail(email)) {
    errors.email = "A valid email is required.";
  }

  if (!isStrongPassword(password)) {
    errors.password = "Password must be at least 8 characters.";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};

module.exports = {
  isValidEmail,
  isStrongPassword,
  isRequired,
  isPositiveNumber,
  validateRegistration,
};
