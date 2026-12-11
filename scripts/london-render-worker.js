import { createFlightPlayer } from "./london-renderer.js"

let player
self.onmessage=({data})=>{
  if (data.canvas) {
    player=createFlightPlayer(data.canvas,(type,seconds)=>self.postMessage({type,seconds}))
  }
  player.update(data.state)
}
