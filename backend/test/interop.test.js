import test from "node:test";
import assert from "node:assert/strict";
import {
  extractScopedPayload,
  fromLegacyCsvOrKv,
  isValidAadhaarVerhoeff,
  maskAadhaar,
  normalizeToCanonicalCitizen,
  runDataQualityChecks,
  toLegacyCsvRow,
} from "../src/interoperability.js";

test("normalizeToCanonicalCitizen maps legacy and nested inputs into praaman.citizen.v1", () => {
  const canonical = normalizeToCanonicalCitizen({
    personalDetails: {
      firstName: "Aarav",
      lastName: "Sharma",
      officialEmail: "aarav@example.in",
      dob: "2003-08-14",
    },
    contactDetails: {
      phoneNumber: "9876543210",
      district: "Pune",
      state: "Maharashtra",
      pincode: "411005",
    },
    identityDetails: {
      docNumber: "999999990019",
      panNumber: "ABCDE1234F",
      aadhaarVerified: true,
    },
    bankDetails: {
      bankName: "State Bank of India",
      ifsc: "SBIN0000454",
      accountNumber: "123456784821",
    },
  });

  assert.equal(canonical.schemaVersion, "praaman.citizen.v1");
  assert.equal(canonical.basic.fullName, "Aarav Sharma");
  assert.equal(canonical.basic.email, "aarav@example.in");
  assert.equal(canonical.identity.aadhaarMask, "XXXX XXXX 0019");
  assert.equal(canonical.address.state, "Maharashtra");
  assert.equal(maskAadhaar("1234 5678 9012"), "XXXX XXXX 9012");
});

test("isValidAadhaarVerhoeff accepts valid checksums and rejects tampered digits", () => {
  // Known Verhoeff-valid 12-digit test vector: 999999990019
  assert.equal(isValidAadhaarVerhoeff("999999990019"), true);
  assert.equal(isValidAadhaarVerhoeff("999999990018"), false);
  assert.equal(isValidAadhaarVerhoeff("12345"), false);
});

test("runDataQualityChecks scores complete profiles and flags invalid fields", () => {
  const complete = runDataQualityChecks({
    personalDetails: {
      fullName: "Aarav Sharma",
      email: "aarav@example.in",
      mobile: "9876543210",
      dob: "2003-08-14",
    },
    identityDetails: {
      docNumber: "999999990019",
      panNumber: "ABCDE1234F",
    },
    contactDetails: {
      state: "Maharashtra",
      pincode: "411005",
    },
    bankDetails: {
      bankName: "SBI",
      ifsc: "SBIN0000454",
    },
  });
  assert.equal(complete.score, 100);
  assert.equal(complete.passedCritical, true);
  assert.equal(complete.issues.length, 0);

  const invalid = runDataQualityChecks({
    personalDetails: { fullName: "A", email: "bad-email" },
    identityDetails: { panNumber: "NOTPAN" },
    contactDetails: { state: "Maharashtra", pincode: "12" },
  });
  assert.equal(invalid.passedCritical, false);
  assert.ok(invalid.score < 50);
  assert.ok(invalid.issues.some((i) => i.field === "identity.pan"));
  assert.ok(invalid.issues.some((i) => i.field === "address.state_pincode"));
});

test("extractScopedPayload enforces DPDP scope minimization and bank masking", () => {
  const profile = {
    personalDetails: { fullName: "Priya Verma", email: "priya@example.in" },
    identityDetails: { docNumber: "999999990019", aadhaarVerified: true },
    bankDetails: { bankName: "HDFC Bank", ifsc: "HDFC0001234", accountNumber: "998877664321", verified: true },
    educationEmployment: { highestQualification: "M.Sc", employer: "NIC" },
  };

  const restricted = extractScopedPayload(profile, ["basic", "education"]);
  assert.ok(restricted.shared.basic);
  assert.ok(restricted.shared.education);
  assert.equal(restricted.shared.bank, undefined);
  assert.equal(restricted.shared.identity, undefined);
  assert.ok(restricted.blocked.includes("bank"));
  assert.ok(restricted.blocked.includes("biometricRaw"));

  const withBank = extractScopedPayload(profile, ["bank", "identity"]);
  assert.equal(withBank.shared.bank.accountNumberMasked, "••••4321");
  assert.equal("accountNumber" in withBank.shared.bank, false);
  assert.equal(withBank.shared.identity.aadhaarMask, "XXXX XXXX 0019");
});

test("toLegacyCsvRow and fromLegacyCsvOrKv round-trip CSV and KV payloads", () => {
  const csv = toLegacyCsvRow({
    personalDetails: {
      fullName: "Rohan Kulkarni",
      dob: "1999-05-20",
      gender: "Male",
      email: "rohan@example.in",
      mobile: "9123456789",
    },
    contactDetails: {
      district: "Pune, Urban",
      state: "Maharashtra",
      pincode: "411001",
    },
    educationEmployment: {
      highestQualification: "B.E.",
    },
    bankDetails: {
      bankName: "Bank of Maharashtra",
      ifsc: "MAHB0000001",
    },
  });

  const parsedCsv = fromLegacyCsvOrKv(csv);
  assert.equal(parsedCsv.schemaVersion, "praaman.citizen.v1");
  assert.equal(parsedCsv.basic.fullName, "Rohan Kulkarni");
  assert.equal(parsedCsv.address.district, "Pune, Urban");
  assert.equal(parsedCsv.address.pincode, "411001");
  assert.equal(parsedCsv.bank.ifsc, "MAHB0000001");

  const parsedKv = fromLegacyCsvOrKv("full_name=Meera Nair\nstate=Kerala\npincode=682001\nemail=meera@example.in");
  assert.equal(parsedKv.basic.fullName, "Meera Nair");
  assert.equal(parsedKv.address.state, "Kerala");
  assert.equal(parsedKv.basic.email, "meera@example.in");
});
