namespace tinyBot {
    export enum Side {
        //% block="left"
        Left = 0,
        //% block="right"
        Right = 1,
    }

    export enum Turn {
        //% block="left"
        Left = 1,
        //% block="right"
        Right = -1,
    }

    export enum MotorDirection {
        //% block="normal"
        Normal = 1,
        //% block="reversed"
        Reversed = -1,
    }

    export enum BlackReads {
        //% block="1"
        One = 1,
        //% block="0"
        Zero = 0,
    }

    /** Ready-made settings for one kind of track. */
    export enum Profile {
        //% block="curves"
        Curves = 0,
        //% block="careful"
        Careful = 1,
        //% block="junction"
        Junction = 2,
        //% block="straight"
        Straight = 3,
    }

    export enum Light {
        //% block="off"
        Off = 0x000000,
        //% block="red"
        Red = 0xff0000,
        //% block="green"
        Green = 0x00ff00,
        //% block="blue"
        Blue = 0x0000ff,
        //% block="yellow"
        Yellow = 0xffff00,
        //% block="purple"
        Purple = 0xff00ff,
        //% block="cyan"
        Cyan = 0x00ffff,
        //% block="white"
        White = 0xffffff,
    }
}
