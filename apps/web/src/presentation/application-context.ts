import type {
  AuthSession,
  TopicNotes,
  TopicReader,
  TopicCreator,
  TopicRenamer,
  TopicDetailReader,
} from "@schedule/application";
import { createContext, useContext } from "react";

type Services = {
  auth: AuthSession;
  notes: TopicNotes;
  topics: TopicReader;
  topicDetail: TopicDetailReader;
  createTopic: TopicCreator;
  renameTopic: TopicRenamer;
};
const ApplicationContext = createContext<Services | null>(null);
export const ApplicationProvider = ApplicationContext.Provider;

function useServices() {
  const services = useContext(ApplicationContext);
  if (!services) {
    throw new Error("ApplicationProvider is required");
  }
  return services;
}

export function useAuthSession() {
  return useServices().auth;
}
export function useTopicReader() {
  return useServices().topics;
}
export function useTopicCreator() {
  return useServices().createTopic;
}
export function useTopicDetailReader() {
  return useServices().topicDetail;
}
export function useTopicRenamer() {
  return useServices().renameTopic;
}
export function useNotes() {
  return useServices().notes;
}
