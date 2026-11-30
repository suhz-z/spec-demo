import { fireEvent, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getPlot } from "./flow-data";
import { DetailsPage } from "./details-page";
import { FlowProvider, resetFlow, useFlow, type FlowCustomer } from "./flow-provider";

const plot3 = getPlot("3");
if (!plot3) throw new Error("Plot 3 is missing from the source plan");

const push = vi.fn();

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.ComponentProps<"a">) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

const SAVED_CUSTOMER: FlowCustomer = {
  name: "Saved Buyer",
  mobile: "9876543210",
  email: "saved@example.com",
};

function SeedSavedCustomer({ customer }: { customer: FlowCustomer }) {
  const { saveCustomer } = useFlow();
  useEffect(() => {
    saveCustomer(customer, true);
  }, [customer, saveCustomer]);
  return null;
}

beforeEach(() => {
  window.scrollTo = vi.fn();
  window.sessionStorage.clear();
  resetFlow();
  push.mockClear();
});

describe("DetailsPage", () => {
  it("marks every customer field as required", () => {
    render(
      <FlowProvider>
        <DetailsPage plot={plot3} />
      </FlowProvider>,
    );

    expect(screen.getAllByText("*")).toHaveLength(4);
    expect(screen.getByLabelText("Full name")).toBeRequired();
    expect(screen.getByLabelText("Mobile number")).toBeRequired();
    expect(screen.getByLabelText("Email address")).toBeRequired();
    expect(screen.getByRole("checkbox")).toBeRequired();
  });

  it("prefills name and email from the signed-in account", () => {
    render(
      <FlowProvider>
        <DetailsPage
          plot={plot3}
          initialCustomer={{ name: "Asha Buyer", email: "asha@example.com" }}
        />
      </FlowProvider>,
    );

    expect(screen.getByLabelText("Full name")).toHaveValue("Asha Buyer");
    expect(screen.getByLabelText("Email address")).toHaveValue("asha@example.com");
    // Accounts do not hold a mobile number, so the buyer still supplies it.
    expect(screen.getByLabelText("Mobile number")).toHaveValue("");
  });

  it("keeps details saved in this session ahead of account defaults", () => {
    render(
      <FlowProvider>
        <SeedSavedCustomer customer={SAVED_CUSTOMER} />
        <DetailsPage
          plot={plot3}
          initialCustomer={{ name: "Account Buyer", email: "account@example.com" }}
        />
      </FlowProvider>,
    );

    expect(screen.getByLabelText("Full name")).toHaveValue("Saved Buyer");
    expect(screen.getByLabelText("Mobile number")).toHaveValue("9876543210");
    expect(screen.getByLabelText("Email address")).toHaveValue("saved@example.com");
  });

  it("validates the form and continues to review with real plot facts", () => {
    render(
      <FlowProvider>
        <DetailsPage plot={plot3} />
      </FlowProvider>,
    );

    expect(screen.queryByText(/please provide your details/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/booking amount on the next step/i)).not.toBeInTheDocument();
    expect(screen.getByText("₹74,75,000")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Plot 3" })).toBeInTheDocument();
    expect(screen.queryByText("₹2.08 Cr")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /review payment/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/valid 10-digit mobile number/i);
    expect(push).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Asha Menon" } });
    fireEvent.change(screen.getByLabelText("Mobile number"), {
      target: { value: "98765abc43210" },
    });
    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "asha@example.com" },
    });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /review payment/i }));

    expect(push).toHaveBeenCalledWith("/plots/3/review");
  });
});
