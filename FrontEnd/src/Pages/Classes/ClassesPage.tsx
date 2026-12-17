import { useTranslation, usePostTranslation } from "../../language";
import { useEffect, useState } from "react";
import { classGroupLabel, usesGrades, getClasses, type ArtClass } from "./ClassesLogic";
import Navbar from "../components/Navbar/Navbar";
import ClassSignup from "../components/ClassSign/ClassSignup";
import ClassesHost from "./ClassesHost";
import "./Classes.css";

type Category = "all" | "kids" | "teens" | "adults" | "college";

type ClassesProps = {
  editMode?: boolean;
  hostLayout?: boolean;
};

export default function ClassesPage({
  editMode = false,
  hostLayout = false,
}: ClassesProps) {
  if (editMode) {
    return <ClassesHost />;
  }

  return <ClassesVisitor hostLayout={hostLayout} />;
}

function ClassesVisitor({ hostLayout }: { hostLayout: boolean }) {
  const t = useTranslation();
  const localize = usePostTranslation();
  const [selectedCategory, setSelectedCategory] = useState<Category>("all");

  const [classes, setClasses] = useState<ArtClass[]>([]);

  useEffect(() => {
    getClasses()
      .then((data) => {
        setClasses(data);
      })
      .catch((error) => {
        console.error("Error loading classes:", error);
      });
  }, []);

  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

  const times = [
    "09:00",
    "10:00",
    "11:00",
    "12:00",
    "13:00",
    "14:00",
    "15:00",
    "16:00",
    "17:00",
    "18:00",
    "19:00",
    "20:00",
  ];
  return (
    <div className="classes-page">
      {!hostLayout && <Navbar />}
      <main className="classes-main">
        <section className="classes-header">
          <h1>{t("Find Your Class")}</h1>

          <p>
            {t("Explore our weekly schedule and find the class that works best for you and your family.")}
          </p>
          <section className="class-filters">
            <button
              className={selectedCategory === "all" ? "active" : ""}
              onClick={() => setSelectedCategory("all")}
            >
              {t("All Classes")}
            </button>

            <button
              className={selectedCategory === "kids" ? "active" : ""}
              onClick={() => setSelectedCategory("kids")}
            >
              {t("Kids")}
            </button>

            <button
              className={selectedCategory === "teens" ? "active" : ""}
              onClick={() => setSelectedCategory("teens")}
            >
              {t("Teens 12–18")}
            </button>

            <button
              className={selectedCategory === "adults" ? "active" : ""}
              onClick={() => setSelectedCategory("adults")}
            >
              {t("Adults")}
            </button>

            <button
              className={selectedCategory === "college" ? "active" : ""}
              onClick={() => setSelectedCategory("college")}
            >
              {t("College Preparation")}
            </button>
          </section>
        </section>

        <section className="schedule-section">
          <div className="schedule-heading">
            <h2>{t("Weekly Schedule")}</h2>

            <p>
              {t("View the weekly class times and select the category that interests you.")}
            </p>
          </div>

          <div className="weekly-calendar">
            <div className="calendar-header">
              <div className="time-header"></div>

              {days.map((day) => (
                <div className="day-header" key={day}>
                  {t(day)}
                </div>
              ))}
            </div>

            <div className="calendar-body">
              <div className="time-column">
                {times.map((time) => (
                  <div className="time-slot" key={time}>
                    {time}
                  </div>
                ))}
              </div>

              {days.map((day) => (
                <div className="day-column" key={day}>
                  {times.map((time) => (
                    <div className="calendar-cell" key={time}></div>
                  ))}

                  {classes
                    .filter(
                      (artClass) =>
                        selectedCategory === "all" ||
                        artClass.category === selectedCategory,
                    )
                    .flatMap((artClass) =>
                      artClass.schedules
                        .filter((schedule) => schedule.dayOfWeek === day)
                        .map((schedule) => (
                          <div
                            className={`calendar-class ${artClass.category}`}
                            key={schedule.id}
                            style={{
                              top: `${
                                (parseInt(schedule.startTime.split(":")[0]) -
                                  9) *
                                  70 +
                                (parseInt(schedule.startTime.split(":")[1]) /
                                  60) *
                                  70
                              }px`,

                              height: `${
                                ((parseInt(schedule.endTime.split(":")[0]) *
                                  60 +
                                  parseInt(schedule.endTime.split(":")[1]) -
                                  (parseInt(schedule.startTime.split(":")[0]) *
                                    60 +
                                    parseInt(
                                      schedule.startTime.split(":")[1],
                                    ))) /
                                  60) *
                                70
                              }px`,
                            }}
                          >
                            <strong>{localize(artClass.name)}</strong>

                            <span>
                              {schedule.startTime.slice(0, 5)}–
                              {schedule.endTime.slice(0, 5)}
                            </span>
                          </div>
                        )),
                    )}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="class-details-section">
          <div className="class-details-heading">
            <h2>{t("Class Details")}</h2>
            <p>
              {t("Learn more about our classes and choose the class that's right for you.")}
            </p>
          </div>

          {classes
            .filter(
              (artClass) =>
                selectedCategory === "all" ||
                artClass.category === selectedCategory,
            )
            .map((artClass) => {
              const scheduleText =
                artClass.schedules?.length > 0
                  ? artClass.schedules
                      .map(
                        (schedule) =>
                          `${t(schedule.dayOfWeek)} (${schedule.startTime.slice(0, 5)}–${schedule.endTime.slice(0, 5)})`,
                      )
                      .join(", ")
                  : t("Schedule not available");

              const firstSchedule = artClass.schedules?.[0];

              return (
                <div className="class-detail" key={artClass.id}>
                  <div className="class-detail-top">
                    <h3>{localize(artClass.name)}</h3>
                    <span>{t(classGroupLabel(artClass))}</span>
                  </div>

                  <p className="class-detail-schedule">{scheduleText}</p>

                  <p className="class-detail-description">
                    {localize(artClass.description ?? "") || t("More information coming soon.")}
                  </p>

                  <div className="class-detail-bottom">
                    <p>
                      {t("Teacher:")}{" "}
                      <strong>{artClass.teacher || t("To be announced")}</strong>
                    </p>

                    {firstSchedule && (
                      <ClassSignup
                        classId={artClass.id}
                        name={localize(artClass.name)}
                        day={firstSchedule.dayOfWeek}
                        time={`${firstSchedule.startTime.slice(0, 5)}–${firstSchedule.endTime.slice(0, 5)}`}
                        gradeGroup={classGroupLabel(artClass)}
                        schoolClass={usesGrades(artClass.category)}
                        totalClasses={12}
                        capacity={artClass.maxStudents ?? 0}
                        registeredCount={artClass.enrolledStudents ?? 0}
                      />
                    )}
                  </div>
                </div>
              );
            })}
        </section>
      </main>
    </div>
  );
}
