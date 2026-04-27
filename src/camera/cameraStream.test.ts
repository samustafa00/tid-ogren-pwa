import { describe, expect, it, vi } from "vitest";
import { stopMediaStreamTracks } from "./cameraStream";

describe("stopMediaStreamTracks", () => {
  it("stops every track on a stream", () => {
    const stopA = vi.fn();
    const stopB = vi.fn();
    const stream = {
      getTracks: () => [{ stop: stopA }, { stop: stopB }]
    } as unknown as MediaStream;

    stopMediaStreamTracks(stream);

    expect(stopA).toHaveBeenCalledTimes(1);
    expect(stopB).toHaveBeenCalledTimes(1);
  });
});
