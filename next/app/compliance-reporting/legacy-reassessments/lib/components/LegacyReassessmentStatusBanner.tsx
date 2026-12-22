import { StatusBanner } from "@/app/lib/components";
import { ReassessmentStatus } from "@/prisma/generated/enums";

export const LegacyReassessmentStatusBanner = (props: {
  status: ReassessmentStatus;
}) => {
  if (props.status === ReassessmentStatus.DRAFT) {
    return (
      <StatusBanner
        variant="warning"
        title="STATUS - Draft"
        primaryText={null}
      />
    );
  } else if (props.status === ReassessmentStatus.SUBMITTED_TO_DIRECTOR) {
    return (
      <StatusBanner
        variant="info"
        title="STATUS - Submitted to Director"
        primaryText={null}
      />
    );
  } else if (props.status === ReassessmentStatus.RETURNED_TO_ANALYST) {
    return (
      <StatusBanner
        variant="returned"
        title="STATUS - Returned"
        primaryText={null}
      />
    );
  } else if (props.status === ReassessmentStatus.ISSUED) {
    return (
      <StatusBanner
        variant="success"
        title="STATUS - Issued"
        primaryText={null}
      />
    );
  }
  return null;
};
