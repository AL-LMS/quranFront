import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import InstitutionReports from "./InstitutionReports";

vi.mock("./InstitutionAdminLayout", () => ({ useInstitutionAdminContext: () => ({ authority: { institution_id: "scope-a", institution_name: "مؤسسهٔ مجاز" } }) }));
vi.mock("../../analytics/AnalyticsPanel", () => ({ default: ({ role, institutionId }) => <output data-testid="scoped-analytics">{role}:{institutionId}</output> }));

describe("institution reports route", () => {
  it("reuses the institution-scoped analytics panel", () => {
    render(<MemoryRouter><InstitutionReports /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "گزارش‌های آموزشی" })).toBeInTheDocument();
    expect(screen.getByTestId("scoped-analytics")).toHaveTextContent("institution:scope-a");
    expect(screen.getByText(/مؤسسهٔ مجاز/)).toBeInTheDocument();
  });
});
