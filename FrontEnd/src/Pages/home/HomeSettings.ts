import workshopImage from "../../assets/workshop.jpg";
import galleryImage from "../../assets/gallery.jpg";
import newsImage from "../../assets/news.jpg";

const slides = [
  {
    image: "workshop",
    title: "Art Workshops",
    description: "Discover our upcoming workshops and create something new.",
    buttonText: "View Workshops",
    link: "/classes",
  },
  {
    image: "gallery",
    title: "Student Gallery",
    description: "Explore artwork and projects created by our students.",
    buttonText: "View Gallery",
    link: "/students",
  },
  {
    image: "news",
    title: "Latest News",
    description: "See the latest news and updates from our art school.",
    buttonText: "Read More",
    link: "/news",
  },
];


const images: Record<string,string> = { workshop: workshopImage, gallery: galleryImage, news: newsImage };
export const slideImage = (key: string) => images[key] ?? key;
export type Slide = typeof slides[number];
export const defaults = {
  slides,
  heading: "Find the right class for you",
  description: "We offer creative art classes for children, teenagers, and adults, as well as programs for students preparing for college. With options in drawing, painting, and more, there's a place for everyone to create, learn, and develop their skills.",
  explore: "Explore Classes",
  signup: "Sign Up",
  announcement: "",
  hidden: [] as string[],
  artists: [] as number[],
  products: [] as number[],
  classImage: null as string | null,
  painting: null as number | null,
  news: null as number | null,
  event: null as number | null,
};
export type Settings = typeof defaults;