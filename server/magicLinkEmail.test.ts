// @vitest-environment node
import { describe, it, expect } from "vitest";
import {
  buildMagicLinkEmailHtml,
  buildMagicLinkSignInButton,
  extractSupabaseActionLink,
} from "./magicLinkEmail";

describe("magicLinkEmail", () => {
  it("extracts action link from generateLink response", () => {
    expect(
      extractSupabaseActionLink({
        properties: { action_link: "https://example.com/auth" },
      }),
    ).toBe("https://example.com/auth");
  });

  it("builds a red sign-in button", () => {
    const button = buildMagicLinkSignInButton("https://joblab.tech/auth");
    expect(button).toContain('href="https://joblab.tech/auth"');
    expect(button).toContain("background:#dc2626");
    expect(button).toContain("color:#ffffff");
    expect(button).toContain("Sign in");
  });

  it("builds branded Job Lab email html", () => {
    const html = buildMagicLinkEmailHtml({
      firstName: "Alex",
      signInUrl: "https://joblab.tech/auth",
      logoUrl: "https://joblab.tech/job-lab-logo.png",
    });

    expect(html).toContain("Sign in to Job Lab");
    expect(html).toContain("Hi Alex");
    expect(html).toContain("job-lab-logo.png");
    expect(html).toContain("background:#dc2626");
    expect(html).toContain("-W.W.");
  });
});
