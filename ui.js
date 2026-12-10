export function updateUI(health){
    const healthIndicator = document.querySelector("#health")
    healthIndicator.textContent = ("Health: " + health)
}