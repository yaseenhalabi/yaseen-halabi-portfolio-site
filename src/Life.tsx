import { ChevronRight } from 'lucide-react'
import catan from "./assets/catan.webp"
import merch from "./assets/merch.webp"
import mtc from "./assets/mtc.webp"
import onepiece from "./assets/onepiece.webp"
import syria from "./assets/syria.webp"
import thaakat from "./assets/thaakat.webp"
import turkish from "./assets/turkish.webp"
import cat from "./assets/cat.webp"
import chess from "./assets/chess.webp"
import wopo from "./assets/wopo.webp"
import smash from "./assets/smash.webp"
import favoritedrink from "./assets/favoritedrink.webp"
import muslim from "./assets/muslim.webp"
import { Link } from "wouter"

function Life() {
  
  const IMAGE_LIST = [
    [wopo, "I used to be good at this sport", 575, 384],
    [merch, "I designed this merch", 307, 384],
    [catan, "I play this", 285, 351],
    [mtc, "President of this club", 404, 384],
    [favoritedrink, "My favorite drink", 346, 384],
    [onepiece, "I'm fully caught up", 660, 371],
    [syria, "My origin", 624, 384],
    [thaakat, "I designed this merch", 384, 384],
    [smash, "I would probably beat you in this", 238, 384],
    [muslim, "I'm Muslim", 384, 384],
    [turkish, "I designed this tshirt", 431, 384],
    [cat, "My cat", 288, 384],
    [chess, "I play this sometimes", 384, 384],
  ] as const


  return (
    <div className="flex flex-col md:flex-row min-h-dvh md:items-stretch">
      <div className="">
        <div className="md:text-6xl text-3xl w-full text-center md:text-left px-5 changa-one-regular mt-5">My Life</div>
        <div className="flex flex-wrap gap-4 p-4">
          {IMAGE_LIST.map(image => 
            <div key={image[0]} className="flex flex-col justify-center items-center">
              <img width={image[2]} height={image[3]} alt="" decoding="async" loading="lazy" src={image[0]} className="h-40 w-auto object-contain"/>
              <div>{image[1]}</div>
            </div>
          )}
        </div>
      </div>
      <div className="flex w-full md:w-auto flex-1 md:flex-none">
        <Link href="/" className="bg-red-400 md:w-70 w-full py-10 text-white text-xl font-bold flex justify-center items-center cursor-pointer"><span>Home</span><ChevronRight /></Link>
      </div>
      {/* <div class="subtitle">This code was handcrafted without AI code/design</div> */}
    </div>
  )
}

export default Life
