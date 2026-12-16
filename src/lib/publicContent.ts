import { useEffect, useState } from "react";
import {
  createSlug,
  featuredProjects,
  scheduleEntries as fallbackScheduleEntries,
} from "../data/community";
import {
  defaultLeaderboard,
  normalizeLeaderboard,
  type LeaderboardEntry,
} from "../data/leaderboard";
import { supabase } from "./supabase";

export interface PublicScheduleEntry {
  title: string;
  description: string;
  date: string;
  month: string;
  status: string;
}

export interface PublicProject {
  title: string;
  creator: string;
  category: string;
  image: string;
  additionalImages?: string[];
  description?: string;
}

function displayDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  return {
    month: new Intl.DateTimeFormat("en-GB", { month: "short" })
      .format(date)
      .toUpperCase(),
    date: new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
    }).format(date),
  };
}

async function fetchScheduleEntries(): Promise<PublicScheduleEntry[]> {
  if (!supabase) return fallbackScheduleEntries;

  const { data: schedules, error: scheduleError } = await supabase
    .from("schedules")
    .select("id")
    .eq("status", "published");
  if (scheduleError) throw scheduleError;

  const scheduleIds = (schedules ?? []).map(
    (schedule: { id: string }) => schedule.id,
  );
  if (scheduleIds.length === 0) return fallbackScheduleEntries;

  const { data, error } = await supabase
    .from("schedule_entries")
    .select("title, description, event_date, status")
    .in("schedule_id", scheduleIds)
    .order("sort_order", { ascending: true })
    .order("event_date", { ascending: true });
  if (error) throw error;

  return (data ?? []).map(
    (entry: {
      title: string;
      description: string | null;
      event_date: string;
      status: "upcoming" | "completed";
    }) => ({
      title: entry.title,
      description: entry.description ?? "",
      ...displayDate(entry.event_date),
      status: entry.status,
    }),
  );
}

async function fetchProjects(): Promise<PublicProject[]> {
  if (!supabase) return featuredProjects;

  const { data, error } = await supabase
    .from("published_projects")
    .select(
      "title, creator_name, description, technologies, cover_image_url, additional_images",
    )
    .order("published_at", { ascending: false });
  if (error) throw error;
  if (!data?.length) return featuredProjects;

  return data.map(
    (project: {
      title: string;
      creator_name: string;
      description: string;
      technologies: string | null;
      cover_image_url: string | null;
      additional_images: unknown;
    }) => ({
      title: project.title,
      creator: project.creator_name,
      category: project.technologies || "Project",
      image:
        project.cover_image_url ||
        featuredProjects[0].image,
      additionalImages: Array.isArray(project.additional_images)
        ? project.additional_images.filter(
            (image): image is string => typeof image === "string",
          )
        : [],
      description: project.description,
    }),
  );
}

export function usePublishedSchedule() {
  const [entries, setEntries] = useState<PublicScheduleEntry[]>(
    fallbackScheduleEntries,
  );

  useEffect(() => {
    let active = true;
    void fetchScheduleEntries()
      .then((nextEntries) => {
        if (active) setEntries(nextEntries);
      })
      .catch((error: unknown) => {
        if (active) console.error("Unable to load published schedule:", error);
      });

    return () => {
      active = false;
    };
  }, []);

  return entries;
}

export function usePublishedProjects() {
  const [projects, setProjects] = useState<PublicProject[]>(featuredProjects);

  useEffect(() => {
    let active = true;
    void fetchProjects()
      .then((nextProjects) => {
        if (active) setProjects(nextProjects);
      })
      .catch((error: unknown) => {
        if (active) console.error("Unable to load published projects:", error);
      });

    return () => {
      active = false;
    };
  }, []);

  return projects;
}

export function usePublishedLeaderboard() {
  const [entries, setEntries] = useState<LeaderboardEntry[]>(defaultLeaderboard);
  const [isPublished, setIsPublished] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      if (!supabase) return;
      try {
        const { data, error } = await supabase
          .from("homepage_content")
          .select("content")
          .eq("id", "leaderboard")
          .eq("status", "published")
          .maybeSingle();
        if (error) throw error;
        if (!active || !data) return;
        setEntries(normalizeLeaderboard(data.content));
        setIsPublished(true);
      } catch (error: unknown) {
        if (active) console.error("Unable to load published leaderboard:", error);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  return { entries, isPublished };
}

export function projectPath(project: PublicProject) {
  return `/projects/${createSlug(project.title)}`;
}
