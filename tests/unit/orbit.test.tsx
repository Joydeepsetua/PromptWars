import { render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { Orbit } from "@/features/workspace/orbit";

function transforms(root: HTMLElement) {
  return Array.from(root.querySelectorAll("ellipse"), (ellipse) =>
    ellipse.getAttribute("transform"),
  );
}

it("keeps orbit transforms stable across small runtime differences in sine", () => {
  const server = document.createElement("div");
  server.innerHTML = renderToStaticMarkup(<Orbit />);
  const expected = transforms(server);
  expect(expected).toHaveLength(72);
  expect(expected[16]).toBe("rotate(40) translate(-21.651 0)");

  const sin = Math.sin;
  const spy = vi.spyOn(Math, "sin").mockImplementation((x) => sin(x) + Number.EPSILON);
  try {
    expect(transforms(render(<Orbit />).container)).toEqual(expected);
  } finally {
    spy.mockRestore();
  }
});
