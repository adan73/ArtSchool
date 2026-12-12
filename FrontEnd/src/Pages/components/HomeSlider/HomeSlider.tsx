import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./HomeSlider.css";

import { slideImage, type Slide } from "../../home/HomeSettings";

function HomeSlider({ slides }: { slides: Slide[] }) {
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    if (slides.length < 2) return;
    const timer = setInterval(() => {
      setCurrentSlide((current) =>
        current === slides.length - 1 ? 0 : current + 1
      );
    }, 5000);

    return () => clearInterval(timer);
  }, [slides.length]);

  return (
    <section className="home-slider">

      <div
        className="slider-track"
        style={{
          transform: `translateX(-${currentSlide * 100}%)`,
        }}
      >
        {slides.map((slide, index) => (
          <div className="slide" key={index}>

            <img
              className="slider-image"
              src={slideImage(slide.image)}
              alt={slide.title}
            />

            <div className="slider-overlay"></div>

            <div className="slider-content">
              <h1>{slide.title}</h1>

              <p>{slide.description}</p>

              <Link className="slider-button" to={slide.link}>
                {slide.buttonText}
              </Link>
            </div>

          </div>
        ))}
      </div>

      <div className="slider-dots">
        {slides.map((_, index) => (
          <button
            key={index}
            className={`slider-dot ${
              index === currentSlide ? "active" : ""
            }`}
            onClick={() => setCurrentSlide(index)}
            aria-label={`Go to slide ${index + 1}`}
          />
        ))}
      </div>

    </section>
  );
}

export default HomeSlider;