import useCollection from "../../useCollection";
import LoadState from "../../LoadState";
import { useTranslation, usePostTranslation } from "../../language";
import { useState } from "react";
import { classGroupLabel, usesGrades, getClasses } from "./ClassesLogic";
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

  const { items: classes, loading, error, retry } = useCollection(getClasses);
  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const schedules = classes.flatMap(item => item.schedules ?? []);
  const start = Math.min(9, ...schedules.map(s => Number(s.startTime.slice(0, 2))));
  const end = Math.max(21, ...schedules.map(s => Number(s.endTime.slice(0, 2)) + (s.endTime.slice(3,5) === "00" ? 0 : 1)));
  const times = Array.from({length: end - start}, (_, i) => String(start + i).padStart(2, "0") + ":00");
  const visible = classes.filter(c => selectedCategory === "all" || c.category === selectedCategory);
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
              {t("Teens")}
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

        {loading ? <LoadState /> : error ? <LoadState retry={retry} /> : !visible.length ? <p role="status">{t("No classes available.")}</p> : <>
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

                  {visible
                    .flatMap((artClass) =>
                      artClass.schedules
                        .filter((schedule) => schedule.dayOfWeek === day)
                        .map((schedule) => (
                          <div
                            className={`calendar-class ${artClass.category}`}
                            key={schedule.id}
                            style={{
                              top: `${
                                (parseInt(schedule.startTime.split(":")[0]) - start) *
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

          {visible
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

                    {artClass.schedules?.length > 0 && (
                      <ClassSignup
                        classId={artClass.id}
                        name={localize(artClass.name)}
                        schedule={scheduleText}
                        gradeGroup={classGroupLabel(artClass)}
                        schoolClass={usesGrades(artClass.category)}
                        capacity={artClass.maxStudents ?? 0}
                        registeredCount={artClass.enrolledStudents ?? 0}
                      />
                    )}
                  </div>
                </div>
              );
            })}
        </section>
      </>}
      </main>
    </div>
  );
}
