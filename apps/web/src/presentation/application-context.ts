import type {
  AuthSession,
  TopicReader,
  TopicCreator,
  TopicDetailReader,
} from "@schedule/application";
import { createContext, useContext } from "react";

type Services = {
  auth: AuthSession;
  topics: TopicReader;
  topicDetail: TopicDetailReader;
  createTopic: TopicCreator;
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
