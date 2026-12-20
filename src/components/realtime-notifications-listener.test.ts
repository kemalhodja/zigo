import { describe, expect, it } from "vitest";

import { formatNotificationAlert } from "./realtime-notifications-listener";

describe("formatNotificationAlert", () => {
  it("formats typed notification payloads into Turkish alerts", () => {
    const likeAlert = formatNotificationAlert({
      id: "n1",
      type: "like",
      actor_name: "Elif Hoca",
    });
    expect(likeAlert.title).toBe("Yeni Beğeni");
    expect(likeAlert.body).toContain("Elif Hoca");

    const lessonAlert = formatNotificationAlert({
      id: "n2",
      type: "lesson_request",
    });
    expect(lessonAlert.title).toBe("Özel Ders Talebi");
  });

  it("prefers explicit title and message when provided", () => {
    const custom = formatNotificationAlert({
      id: "n3",
      title: "Zigo Plus Aktif",
      message: "Aboneliğiniz başarıyla tanımlandı.",
    });
    expect(custom.title).toBe("Zigo Plus Aktif");
    expect(custom.body).toBe("Aboneliğiniz başarıyla tanımlandı.");
  });
});
