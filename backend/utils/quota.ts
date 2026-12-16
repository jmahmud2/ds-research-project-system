/** Topic hiding for later rounds, matching Capstone catalog rules. */
import { prisma } from "../database/index.js";

/** Hide topics with no remaining group places once a later round starts. */
export async function hideFilledTopics() {
  const topics = await prisma.topic.findMany({
    where: { visibleToStudents: true },
    select: { id: true, groupQuota: true },
  });
  const filledIds: number[] = [];
  for (const topic of topics) {
    const accepted = await prisma.application.count({ where: { topicId: topic.id, status: "accepted" } });
    if (accepted >= topic.groupQuota) filledIds.push(topic.id);
  }
  if (filledIds.length === 0) return { hidden: 0 };
  await prisma.topic.updateMany({
    where: { id: { in: filledIds } },
    data: { visibleToStudents: false },
  });
  return { hidden: filledIds.length };
}

/** True if any of these students was rejected from this topic (they must not see it again). */
export async function wasRejectedFromTopic(topicId: number, studentIds: number[]) {
  if (studentIds.length === 0) return false;
  const rejected = await prisma.application.findFirst({
    where: {
      topicId,
      status: "rejected",
      group: { members: { some: { userId: { in: studentIds } } } },
    },
  });
  return Boolean(rejected);
}
