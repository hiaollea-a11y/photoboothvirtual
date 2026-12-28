export type EventStatus = "draft" | "scheduled" | "active" | "expired" | "archived";

export type EventSettings = {
  allow_camera: boolean;
  allow_voice_message: boolean;
  allow_guest_download: boolean;
  max_photos_per_submission: number;
  max_voice_duration_seconds: number;
  gallery_visibility: "private";
};

export type WeddingEvent = {
  id: string;
  organization_id: string;
  slug: string;
  couple_names: string;
  event_date: string;
  timezone: string;
  locale: string;
  status: EventStatus;
  settings: EventSettings;
};
