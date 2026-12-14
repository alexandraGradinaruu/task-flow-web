import { describe, expect, it } from "vitest";
import { validateEmail, validateLogin, validatePassword, validateSignup } from "./AuthValidator";

describe("AuthValidator", () => {
  it("rejects invalid emails", () => {
    expect(validateEmail("")).toBeDefined();
    expect(validateEmail("abc")).toBeDefined();
    expect(validateEmail("a@b")).toBeDefined();
    expect(validateEmail("you@example.com")).toBeUndefined();
  });

  it("requires passwords of at least 8 characters on signup", () => {
    expect(validatePassword("1234567")).toBeDefined();
    expect(validatePassword("12345678")).toBeUndefined();
  });

  it("validates the whole signup form", () => {
    const errors = validateSignup({ fullName: "", email: "x", password: "1" });
    expect(Object.keys(errors).sort()).toEqual(["email", "fullName", "password"]);
    expect(validateSignup({ fullName: "Ana Pop", email: "ana@x.com", password: "password1" })).toEqual({});
  });

  it("does not enforce password length on login", () => {
    expect(validateLogin({ email: "a@b.co", password: "x" })).toEqual({});
    expect(validateLogin({ email: "a@b.co", password: "" }).password).toBeDefined();
  });
});
